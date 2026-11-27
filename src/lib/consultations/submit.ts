'use server';

import { headers } from 'next/headers';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/rateLimit';
import { renderTemplate } from '@/lib/integrations/email';
import { sendLoggedEmail } from '@/lib/integrations/email/log.server';
import { loadCoefficients } from '@/lib/pricing/loadCoefficients.server';
import { computePrice } from '@/lib/pricing/calculate';
import { consultationSchema } from './schema';
import type { ConsultationResult } from './schema';
import { recordConsent } from '@/lib/marketing/consent';

function clientIp(): string {
  const h = headers();
  const fwd = h.get('x-forwarded-for');
  return (fwd ? fwd.split(',')[0] : h.get('x-real-ip'))?.trim() || 'unknown';
}

/**
 * Submit a consultation request ("Osäker?"). No payment. Saves the full configuration +
 * a SERVER-recomputed price snapshot (never trust the client price), contact details and
 * an optional photo path, as a quote with kind='consultation'. Emails customer + admin.
 */
export async function submitConsultation(input: unknown): Promise<ConsultationResult> {
  const parsed = consultationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltig förfrågan' };
  }
  if (!(await checkRateLimit(`consultation:${clientIp()}`, 5, 3600))) {
    return { ok: false, error: 'För många förfrågningar. Försök igen senare.' };
  }
  if (!supabaseAdmin) return { ok: false, error: 'Tjänsten är inte tillgänglig just nu.' };

  const { config: c, ...d } = parsed.data;

  // Recompute the price server-side.
  const coeffs = await loadCoefficients();
  const p = computePrice(
    { widthMm: c.widthMm, heightMm: c.heightMm, thicknessMm: c.thicknessMm, quantity: 1, addOns: c.addOns },
    coeffs,
  );
  const inclTotal = p.priceInclMomsOre * c.quantity;
  const exTotal = p.priceExMomsOre * c.quantity;

  const { data, error } = await supabaseAdmin
    .from('quotes')
    .insert({
      kind: 'consultation',
      source: 'configurator',
      status: 'new',
      name: d.name,
      email: d.email,
      phone: d.phone,
      preferred_contact_time: d.preferredContactTime,
      photo_url: d.photoPath,
      message: d.note,
      price_incl_moms_ore: inclTotal,
      price_ex_moms_ore: exTotal,
    })
    .select('id, quote_number')
    .single();

  if (error || !data) return { ok: false, error: 'Kunde inte skicka förfrågan. Försök igen.' };
  const q = data as { id: string; quote_number: string };

  await supabaseAdmin.from('quote_items').insert({
    quote_id: q.id,
    model_code: c.modelCode,
    config: { ...c, modelName: d.modelName },
    quantity: c.quantity,
  });

  if (d.marketingConsent) await recordConsent({ email: d.email, name: d.name, source: 'consultation', ip: clientIp() });

  // Emails (best-effort, logged to email_messages).
  try {
    const tpl = await renderTemplate('consultation_received', { name: d.name, quote_number: q.quote_number });
    if (tpl) await sendLoggedEmail({ to: d.email, subject: tpl.subject, text: tpl.text, templateKey: 'consultation_received' });
    const adminTo = process.env.ADMIN_NOTIFY_EMAIL ?? 'info@sakerhetab.se';
    const adminTpl = await renderTemplate('admin_new_consultation', { quote_number: q.quote_number });
    if (adminTpl) await sendLoggedEmail({ to: adminTo, subject: adminTpl.subject, text: adminTpl.text, templateKey: 'admin_new_consultation' });
  } catch {
    /* email must not fail the submission */
  }

  return { ok: true, quoteNumber: q.quote_number };
}
