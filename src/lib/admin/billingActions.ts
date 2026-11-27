'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser, canManage } from './auth';
import { logAudit } from './audit';
import { ensureOrderDocument } from '@/lib/billing/documents';
import { paymentMethodLabel } from '@/lib/billing/paymentMethod';

type Result = { ok: true; message?: string } | { ok: false; error: string };

async function auth() {
  const admin = await getAdminUser();
  return admin && supabaseAdmin && canManage(admin.role) ? admin : null;
}

const paidSchema = z.object({
  orderId: z.string().uuid(),
  method: z.enum(['bankgiro', 'swish', 'cash', 'card', 'klarna', 'invoice']),
  date: z.string().optional(),
  note: z.string().max(500).default(''),
});

/** Mark an order paid manually with a method + date + note. Logged in Granskningslogg. */
export async function markPaidManual(input: unknown): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const parsed = paidSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltiga uppgifter.' };
  const d = parsed.data;

  const { data: order } = await supabaseAdmin!.from('orders').select('order_number, status, total_ore').eq('id', d.orderId).maybeSingle();
  const o = order as { order_number: string; status: string; total_ore: number } | null;
  if (!o) return { ok: false, error: 'Ordern hittades inte.' };
  if (!['awaiting_payment', 'invoiced', 'placed'].includes(o.status)) return { ok: false, error: 'Ordern väntar inte på betalning.' };

  const paidAt = d.date ? new Date(`${d.date}T12:00:00`).toISOString() : new Date().toISOString();
  const actor = { kind: 'admin' as const, id: admin.id };
  const fullNote = `Betald via ${paymentMethodLabel(d.method)}${d.note ? ` — ${d.note}` : ''}`;

  await supabaseAdmin!.from('orders').update({ status: 'paid' }).eq('id', d.orderId);
  await supabaseAdmin!.from('order_events').insert({ order_id: d.orderId, from_status: o.status, to_status: 'paid', actor, note: fullNote });
  await supabaseAdmin!.from('orders').update({ status: 'in_production' }).eq('id', d.orderId);
  await supabaseAdmin!.from('order_events').insert({ order_id: d.orderId, from_status: 'paid', to_status: 'in_production', actor, note: 'Skickad till produktion' });

  // Settle a pending payment row, or record a manual one.
  const { data: pend } = await supabaseAdmin!.from('payments').select('id').eq('order_id', d.orderId).eq('status', 'pending').order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (pend) {
    await supabaseAdmin!.from('payments').update({ status: 'succeeded', method: d.method }).eq('id', (pend as { id: string }).id);
  } else {
    await supabaseAdmin!.from('payments').insert({ order_id: d.orderId, provider: 'manual', method: d.method, status: 'succeeded', amount_ore: o.total_ore, idempotency_key: `manual:${d.orderId}:${Date.now()}` });
  }

  await ensureOrderDocument(d.orderId);
  await supabaseAdmin!.from('invoices').update({ status: 'paid', paid_at: paidAt, payment_method: d.method }).eq('order_id', d.orderId);

  await logAudit(admin, 'order.mark_paid', 'orders', d.orderId, {
    changes: [{ label: 'Betalstatus', before: 'Obetald', after: 'Betald' }],
    method: d.method, date: d.date ?? paidAt.slice(0, 10), note: d.note,
  });
  revalidatePath(`/admin/orders/${o.order_number}`);
  revalidatePath('/admin/invoices');
  return { ok: true, message: 'Markerad som betald.' };
}

/** Create billing documents for any orders that lack one. */
export async function backfillDocuments(): Promise<{ ok: true; created: number } | { ok: false; error: string }> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };

  const { data: orders } = await supabaseAdmin!.from('orders').select('id').order('created_at').limit(2000);
  const { data: invoiced } = await supabaseAdmin!.from('invoices').select('order_id').limit(5000);
  const have = new Set(((invoiced ?? []) as { order_id: string }[]).map((i) => i.order_id));
  const missing = ((orders ?? []) as { id: string }[]).filter((o) => !have.has(o.id));

  for (const o of missing) await ensureOrderDocument(o.id);
  if (missing.length) await logAudit(admin, 'billing.backfill', 'invoices', 'batch', { created: missing.length });
  revalidatePath('/admin/invoices');
  return { ok: true, created: missing.length };
}
