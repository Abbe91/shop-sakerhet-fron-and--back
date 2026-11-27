import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { generateOcr } from './ocr';
import { defaultMethodFor } from './paymentMethod';

/**
 * Ensure an order has exactly one billing document (kvitto for private/direct, faktura for
 * B2B 30-day invoice). Idempotent — no-op if one already exists. Numbered gap-free via the
 * `next_invoice_number()` DB function. Safe to call at placement and again later.
 */
export async function ensureOrderDocument(orderId: string): Promise<void> {
  if (!supabaseAdmin) return;

  const { data: existing } = await supabaseAdmin.from('invoices').select('id').eq('order_id', orderId).limit(1).maybeSingle();
  if (existing) return;

  const { data: order } = await supabaseAdmin
    .from('orders')
    .select('id, customer_id, type, total_ore, vat_ore, placed_at, created_at')
    .eq('id', orderId)
    .maybeSingle();
  const o = order as { id: string; customer_id: string | null; type: string; total_ore: number; vat_ore: number; placed_at: string | null; created_at: string } | null;
  if (!o) return;

  const { data: payRow } = await supabaseAdmin
    .from('payments').select('provider, method').eq('order_id', orderId)
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  const pay = payRow as { provider: string; method: string } | null;

  const provider = pay?.provider ?? (o.type === 'business' ? 'invoice' : 'stripe');
  const isInvoice = provider === 'invoice';
  const method = pay?.method || defaultMethodFor(provider, o.type);
  const kind = isInvoice ? 'invoice' : 'receipt';

  let dueDate: string | null = null;
  if (isInvoice) {
    let terms = 30;
    if (o.customer_id) {
      const { data: c } = await supabaseAdmin.from('customers').select('invoice_terms_days').eq('id', o.customer_id).maybeSingle();
      terms = (c as { invoice_terms_days: number } | null)?.invoice_terms_days ?? 30;
    }
    const d = new Date(o.placed_at ?? o.created_at ?? new Date().toISOString());
    d.setDate(d.getDate() + terms);
    dueDate = d.toISOString().slice(0, 10);
  }

  const { data: numData } = await supabaseAdmin.rpc('next_invoice_number');
  const invoiceNumber = (numData as string | null) ?? `F-${new Date().getFullYear()}-${Date.now()}`;
  const ocr = isInvoice ? generateOcr(invoiceNumber) : '';

  await supabaseAdmin.from('invoices').insert({
    invoice_number: invoiceNumber,
    order_id: o.id,
    customer_id: o.customer_id,
    kind,
    status: 'sent',
    amount_ex_moms_ore: o.total_ore - o.vat_ore,
    vat_ore: o.vat_ore,
    amount_total_ore: o.total_ore,
    due_date: dueDate,
    ocr,
    payment_method: method,
  });
}
