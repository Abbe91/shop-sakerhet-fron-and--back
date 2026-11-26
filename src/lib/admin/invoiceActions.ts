'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser } from './auth';
import { logAudit } from './audit';
import { markOrderPaid, markOrderRefunded } from '@/lib/orders/payment.server';
import { refundStripeBySession } from '@/lib/integrations/payment/stripe';

type Result = { ok: true; message?: string } | { ok: false; error: string };

async function auth() {
  const admin = await getAdminUser();
  return admin && supabaseAdmin && (admin.role === 'owner' || admin.role === 'admin') ? admin : null;
}

/** Create an invoice from an order's totals (numbering is automatic). */
export async function createInvoice(orderId: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };

  const { data: existing } = await supabaseAdmin!.from('invoices').select('id').eq('order_id', orderId).limit(1).maybeSingle();
  if (existing) return { ok: false, error: 'En faktura finns redan för ordern.' };

  const { data: order } = await supabaseAdmin!.from('orders').select('id, customer_id, total_ore, vat_ore').eq('id', orderId).maybeSingle();
  const o = order as { id: string; customer_id: string | null; total_ore: number; vat_ore: number } | null;
  if (!o) return { ok: false, error: 'Ordern hittades inte.' };

  const due = new Date();
  due.setDate(due.getDate() + 30); // 30 dagar netto
  const { data, error } = await supabaseAdmin!
    .from('invoices')
    .insert({
      order_id: o.id,
      customer_id: o.customer_id,
      status: 'draft',
      amount_ex_moms_ore: o.total_ore - o.vat_ore,
      vat_ore: o.vat_ore,
      amount_total_ore: o.total_ore,
      due_date: due.toISOString().slice(0, 10),
    })
    .select('invoice_number')
    .single();
  if (error || !data) return { ok: false, error: 'Kunde inte skapa fakturan.' };

  await logAudit(admin, 'invoice.create', 'invoices', o.id, { invoiceNumber: (data as { invoice_number: string }).invoice_number });
  revalidatePath('/admin/invoices');
  return { ok: true, message: `Faktura ${(data as { invoice_number: string }).invoice_number} skapad.` };
}

/** Set an invoice's status. Marking it paid also marks the order paid (B2B invoice flow). */
export async function setInvoiceStatus(id: string, status: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  if (!['draft', 'sent', 'paid', 'overdue', 'cancelled'].includes(status)) return { ok: false, error: 'Ogiltig status.' };

  const patch: Record<string, unknown> = { status };
  if (status === 'sent') patch.sent_at = new Date().toISOString();
  if (status === 'paid') patch.paid_at = new Date().toISOString();

  const { data: inv } = await supabaseAdmin!.from('invoices').select('order_id, status').eq('id', id).maybeSingle();
  const before = (inv as { status: string } | null)?.status ?? null;
  await supabaseAdmin!.from('invoices').update(patch).eq('id', id);

  if (status === 'paid') {
    const orderId = (inv as { order_id: string } | null)?.order_id;
    if (orderId) await markOrderPaid(orderId); // idempotent: only advances awaiting_payment/placed
  }
  await logAudit(admin, 'invoice.status', 'invoices', id, { changes: [{ label: 'Fakturastatus', before, after: status }] });
  revalidatePath('/admin/invoices');
  return { ok: true };
}

/**
 * Refund an order's payment. Stripe refunds go through Stripe (by session id); manual/invoice
 * are marked refunded. A full refund moves the order to 'refunded'; a partial refund is logged.
 */
export async function refundOrderPayment(orderId: string, amountOre?: number): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };

  const { data: order } = await supabaseAdmin!.from('orders').select('status, total_ore').eq('id', orderId).maybeSingle();
  const o = order as { status: string; total_ore: number } | null;
  if (!o) return { ok: false, error: 'Ordern hittades inte.' };

  const { data: payment } = await supabaseAdmin!
    .from('payments')
    .select('provider, external_ref, status')
    .eq('order_id', orderId)
    .eq('status', 'succeeded')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const pay = payment as { provider: string; external_ref: string; status: string } | null;
  if (!pay) return { ok: false, error: 'Ingen genomförd betalning att återbetala.' };

  const full = amountOre == null || amountOre >= o.total_ore;

  if (pay.provider === 'stripe') {
    const res = await refundStripeBySession(pay.external_ref, full ? undefined : amountOre);
    if (!res.ok) return { ok: false, error: res.error ?? 'Återbetalning misslyckades.' };
  }

  if (full) {
    await markOrderRefunded(orderId); // sets payment refunded + order → refunded + event
  } else {
    await supabaseAdmin!.from('order_events').insert({
      order_id: orderId, from_status: o.status, to_status: o.status,
      actor: { kind: 'admin', id: admin.id }, note: `Delåterbetalning ${Math.round((amountOre ?? 0) / 100)} kr`,
    });
  }
  await logAudit(admin, 'order.refund', 'orders', orderId, { amountOre: full ? o.total_ore : amountOre, provider: pay.provider });
  revalidatePath('/admin/invoices');
  revalidatePath(`/admin/orders`);
  return { ok: true, message: full ? 'Order återbetald.' : 'Delåterbetalning gjord.' };
}
