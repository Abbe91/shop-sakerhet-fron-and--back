import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { renderTemplate } from '@/lib/integrations/email';
import { sendLoggedEmail } from '@/lib/integrations/email/log.server';
import { canTransition } from './stateMachine';

async function logEvent(orderId: string, from: string | null, to: string, note: string) {
  await supabaseAdmin!.from('order_events').insert({ order_id: orderId, from_status: from, to_status: to, actor: { kind: 'system' }, note });
}

/**
 * Mark an order paid from a verified webhook (NEVER from a client redirect). Idempotent:
 * only advances from awaiting_payment/placed. Transitions → paid → in_production (direct
 * flow goes straight to the production queue), marks the payment succeeded, emails the customer.
 */
export async function markOrderPaid(orderId: string, externalRef?: string): Promise<void> {
  if (!supabaseAdmin) return;
  const { data } = await supabaseAdmin.from('orders').select('status, order_number, customer_snapshot').eq('id', orderId).maybeSingle();
  const order = data as { status: string; order_number: string; customer_snapshot: { name?: string; email?: string } } | null;
  if (!order) return;

  // Already processed (paid or further) → no-op (idempotent).
  if (!['awaiting_payment', 'placed'].includes(order.status)) return;

  if (order.status === 'placed' && canTransition('placed', 'awaiting_payment')) {
    await supabaseAdmin.from('orders').update({ status: 'awaiting_payment' }).eq('id', orderId);
    await logEvent(orderId, 'placed', 'awaiting_payment', 'Väntar på betalning');
  }

  await supabaseAdmin.from('orders').update({ status: 'paid' }).eq('id', orderId);
  await logEvent(orderId, 'awaiting_payment', 'paid', 'Betalning mottagen');

  await supabaseAdmin.from('orders').update({ status: 'in_production' }).eq('id', orderId);
  await logEvent(orderId, 'paid', 'in_production', 'Skickad till produktion');

  await supabaseAdmin.from('payments').update({ status: 'succeeded' }).eq('order_id', orderId).eq('status', 'pending');

  try {
    const tpl = await renderTemplate('payment_received', { name: order.customer_snapshot?.name ?? '', order_number: order.order_number });
    if (tpl && order.customer_snapshot?.email) await sendLoggedEmail({ to: order.customer_snapshot.email, subject: tpl.subject, text: tpl.text, templateKey: 'payment_received', orderId });
  } catch {
    /* email failure must not fail webhook processing */
  }

  void externalRef;
}

export async function markPaymentFailed(orderId: string): Promise<void> {
  if (!supabaseAdmin) return;
  await supabaseAdmin.from('payments').update({ status: 'failed' }).eq('order_id', orderId).eq('status', 'pending');
}

export async function markPaymentCanceled(orderId: string): Promise<void> {
  if (!supabaseAdmin) return;
  await supabaseAdmin.from('payments').update({ status: 'cancelled' }).eq('order_id', orderId).eq('status', 'pending');
}

/** Mark an order refunded (from a Stripe refund webhook or admin action). */
export async function markOrderRefunded(orderId: string): Promise<void> {
  if (!supabaseAdmin) return;
  await supabaseAdmin.from('payments').update({ status: 'refunded' }).eq('order_id', orderId);
  const { data } = await supabaseAdmin.from('orders').select('status').eq('id', orderId).maybeSingle();
  const status = (data as { status: string } | null)?.status;
  if (status && status !== 'refunded') {
    await supabaseAdmin.from('orders').update({ status: 'refunded' }).eq('id', orderId);
    await logEvent(orderId, status, 'refunded', 'Återbetald');
  }
}
