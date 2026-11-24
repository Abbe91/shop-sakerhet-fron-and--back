'use server';

import { headers } from 'next/headers';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/rateLimit';
import { quoteSchema } from './schema';
import type { QuoteResult } from './types';

function clientIp(): string {
  const h = headers();
  const fwd = h.get('x-forwarded-for');
  return (fwd ? fwd.split(',')[0] : h.get('x-real-ip'))?.trim() || 'unknown';
}

/**
 * Submit a quote request (models K/S, out-of-range configs, or a /designa import).
 * Validates with Zod, rate-limits by IP, and writes to `quotes` + `quote_items` via the
 * service role (RLS-bypassing, server-only). The price is set by admin later.
 */
export async function submitQuote(input: unknown): Promise<QuoteResult> {
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltig förfrågan' };
  }

  const allowed = await checkRateLimit(`quote:${clientIp()}`, 5, 3600);
  if (!allowed) {
    return { ok: false, error: 'För många förfrågningar. Försök igen senare.' };
  }

  if (!supabaseAdmin) {
    return { ok: false, error: 'Tjänsten är inte tillgänglig just nu.' };
  }

  const q = parsed.data;
  const { data, error } = await supabaseAdmin
    .from('quotes')
    .insert({
      source: q.designRef ? 'designer' : 'shop',
      status: 'new',
      name: q.name,
      email: q.email,
      phone: q.phone,
      company_name: q.companyName,
      org_number: q.orgNumber,
      message: q.message,
      design_ref: q.designRef ?? '',
    })
    .select('id, quote_number')
    .single();

  if (error || !data) {
    return { ok: false, error: 'Kunde inte skicka förfrågan. Försök igen.' };
  }

  await supabaseAdmin.from('quote_items').insert({
    quote_id: (data as { id: string }).id,
    model_code: q.modelCode,
    config: {
      widthMm: q.widthMm ?? null,
      heightMm: q.heightMm ?? null,
      quantity: q.quantity ?? 1,
      designRef: q.designRef ?? null,
    },
    quantity: q.quantity ?? 1,
  });

  // TODO(sakerhetab): send "quote received" + admin notification via EmailProvider (Phase 7).

  return { ok: true, quoteNumber: (data as { quote_number: string }).quote_number };
}
