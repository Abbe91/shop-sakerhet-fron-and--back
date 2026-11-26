'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser } from './auth';
import { logAudit } from './audit';
import { renderTemplate } from '@/lib/integrations/email';
import { sendLoggedEmail } from '@/lib/integrations/email/log.server';
import { getSiteUrl } from '@/lib/siteUrl';
import { loadCoefficients } from '@/lib/pricing/loadCoefficients.server';
import { computePrice } from '@/lib/pricing/calculate';
import { convertQuoteToOrder as convertCore } from '@/lib/consultations/convert';
import type { AddOnId } from '@/lib/pricing/types';

type Result = { ok: true; message?: string } | { ok: false; error: string };

const VALID_STATUSES = ['new', 'priced', 'sent', 'accepted', 'converted', 'declined', 'expired', 'contacted', 'agreed', 'awaiting_payment', 'paid', 'closed'];

async function auth() {
  const admin = await getAdminUser();
  return admin && supabaseAdmin ? admin : null;
}

/** Set the quote/consultation price (öre incl. moms); ex. moms derived. Logged. */
export async function setQuotePrice(id: string, priceInclOre: number): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  if (!Number.isFinite(priceInclOre) || priceInclOre < 0) return { ok: false, error: 'Ogiltigt pris.' };
  const incl = Math.round(priceInclOre);
  const ex = Math.round(incl / 1.25);
  const { data: prev } = await supabaseAdmin!.from('quotes').select('price_incl_moms_ore').eq('id', id).maybeSingle();
  await supabaseAdmin!.from('quotes').update({ price_incl_moms_ore: incl, price_ex_moms_ore: ex }).eq('id', id);
  await logAudit(admin, 'quote.set_price', 'quotes', id, { changes: [{ label: 'Pris (inkl. moms)', before: (prev as { price_incl_moms_ore: number | null } | null)?.price_incl_moms_ore ?? null, after: incl, unit: 'kr' }] });
  revalidatePath(`/admin/quotes/${id}`);
  return { ok: true };
}

/** Edit the spec (mått/tjocklek/antal) after talking to the customer; recompute price. Logged. */
export async function updateQuoteSpec(
  id: string,
  spec: { widthMm: number; heightMm: number; thicknessMm: number; quantity: number },
): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };

  const { data: item } = await supabaseAdmin!.from('quote_items').select('id, config').eq('quote_id', id).limit(1).maybeSingle();
  const it = item as { id: string; config: Record<string, unknown> } | null;
  if (!it) return { ok: false, error: 'Ingen konfiguration att redigera.' };

  const newConfig = { ...it.config, widthMm: spec.widthMm, heightMm: spec.heightMm, thicknessMm: spec.thicknessMm, quantity: spec.quantity };
  const addOns = (Array.isArray(it.config.addOns) ? it.config.addOns : []) as AddOnId[];
  const coeffs = await loadCoefficients();
  const p = computePrice({ widthMm: spec.widthMm, heightMm: spec.heightMm, thicknessMm: spec.thicknessMm, quantity: 1, addOns }, coeffs);

  await supabaseAdmin!.from('quote_items').update({ config: newConfig, quantity: spec.quantity }).eq('id', it.id);
  await supabaseAdmin!.from('quotes').update({ price_incl_moms_ore: p.priceInclMomsOre * spec.quantity, price_ex_moms_ore: p.priceExMomsOre * spec.quantity }).eq('id', id);
  await logAudit(admin, 'quote.update_spec', 'quotes', id, { spec, priceInclOre: p.priceInclMomsOre * spec.quantity });
  revalidatePath(`/admin/quotes/${id}`);
  return { ok: true };
}

export async function changeQuoteStatus(id: string, status: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  if (!VALID_STATUSES.includes(status)) return { ok: false, error: 'Ogiltig status.' };
  await supabaseAdmin!.from('quotes').update({ status }).eq('id', id);
  await logAudit(admin, 'quote.change_status', 'quotes', id, { status });
  revalidatePath(`/admin/quotes/${id}`);
  return { ok: true };
}

/** Email the customer the secure spec-confirmation link (consultation). */
export async function sendConfirmLink(id: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const { data } = await supabaseAdmin!.from('quotes').select('quote_number, name, email, confirm_token').eq('id', id).maybeSingle();
  const q = data as { quote_number: string; name: string; email: string; confirm_token: string } | null;
  if (!q) return { ok: false, error: 'Hittades inte.' };
  const confirmUrl = `${getSiteUrl()}/radgivning/bekrafta/${q.confirm_token}`;
  const tpl = await renderTemplate('consultation_confirm', { name: q.name, quote_number: q.quote_number, confirm_url: confirmUrl });
  if (tpl) await sendLoggedEmail({ to: q.email, subject: tpl.subject, text: tpl.text, templateKey: 'consultation_confirm' });
  await supabaseAdmin!.from('quotes').update({ status: 'contacted' }).eq('id', id).eq('status', 'new');
  await logAudit(admin, 'quote.send_confirm_link', 'quotes', id, {});
  revalidatePath(`/admin/quotes/${id}`);
  return { ok: true, message: 'Bekräftelselänk skickad.' };
}

/** Email the customer the quote (K/S). */
export async function sendQuoteEmail(id: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const { data } = await supabaseAdmin!.from('quotes').select('quote_number, name, email').eq('id', id).maybeSingle();
  const q = data as { quote_number: string; name: string; email: string } | null;
  if (!q) return { ok: false, error: 'Hittades inte.' };
  const tpl = await renderTemplate('quote_sent', { name: q.name, quote_number: q.quote_number });
  if (tpl) await sendLoggedEmail({ to: q.email, subject: tpl.subject, text: tpl.text, templateKey: 'quote_sent' });
  await supabaseAdmin!.from('quotes').update({ status: 'sent' }).eq('id', id);
  await logAudit(admin, 'quote.send', 'quotes', id, {});
  revalidatePath(`/admin/quotes/${id}`);
  return { ok: true, message: 'Offert skickad.' };
}

/** Send a manual payment request (bank/Swish) and move to awaiting_payment. */
export async function sendPaymentRequest(id: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const { data } = await supabaseAdmin!.from('quotes').select('quote_number, name, email, price_incl_moms_ore').eq('id', id).maybeSingle();
  const q = data as { quote_number: string; name: string; email: string; price_incl_moms_ore: number | null } | null;
  if (!q) return { ok: false, error: 'Hittades inte.' };
  if (!q.price_incl_moms_ore) return { ok: false, error: 'Sätt ett pris först.' };

  const { data: setting } = await supabaseAdmin!.from('settings').select('value').eq('key', 'company').maybeSingle();
  const bankgiro = (setting as { value: { bankgiro?: string } } | null)?.value?.bankgiro || '[bankgiro anges]';
  const amountKr = Math.round(q.price_incl_moms_ore / 100);
  const text = `Hej ${q.name},\n\nBetala ${amountKr} kr inkl. moms till bankgiro ${bankgiro}. Ange ${q.quote_number} som referens. Produktionen startar när betalningen registrerats.\n\nTack!\nSäkerhetab`;
  await sendLoggedEmail({ to: q.email, subject: `Betalningsförfrågan ${q.quote_number}`, text, templateKey: 'payment_request' });

  await supabaseAdmin!.from('quotes').update({ status: 'awaiting_payment' }).eq('id', id);
  await logAudit(admin, 'quote.payment_request', 'quotes', id, { amountKr });
  revalidatePath(`/admin/quotes/${id}`);
  return { ok: true, message: 'Betalningsförfrågan skickad.' };
}

/** Convert a quote/consultation to an order. */
export async function convertToOrder(id: string): Promise<Result & { orderNumber?: string }> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const res = await convertCore(id);
  if (!res.ok) return res;
  await logAudit(admin, 'quote.convert', 'quotes', id, { orderNumber: res.orderNumber });
  revalidatePath(`/admin/quotes/${id}`);
  return { ok: true, orderNumber: res.orderNumber, message: `Order ${res.orderNumber} skapad.` };
}
