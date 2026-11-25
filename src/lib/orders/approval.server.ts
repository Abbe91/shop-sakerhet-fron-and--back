import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { getPaymentProviderFor } from '@/lib/integrations/payment';
import { assertTransition, type OrderActor } from './stateMachine';

interface OrderRow {
  id: string;
  order_number: string;
  status: string;
  type: string;
  total_ore: number;
  customer_id: string | null;
}

async function loadOrder(orderId: string): Promise<OrderRow | null> {
  if (!supabaseAdmin) return null;
  const { data } = await supabaseAdmin
    .from('orders')
    .select('id, order_number, status, type, total_ore, customer_id')
    .eq('id', orderId)
    .maybeSingle();
  return (data as OrderRow | null) ?? null;
}

async function setStatus(orderId: string, to: string) {
  await supabaseAdmin!.from('orders').update({ status: to }).eq('id', orderId);
}

async function logEvent(orderId: string, from: string, to: string, actor: OrderActor, note: string) {
  await supabaseAdmin!.from('order_events').insert({ order_id: orderId, from_status: from, to_status: to, actor, note });
}

async function latestDrawingId(orderId: string): Promise<string | null> {
  const { data } = await supabaseAdmin!
    .from('drawings')
    .select('id')
    .eq('order_id', orderId)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

export type ApprovalResult =
  | { ok: true; status: string; instructions?: string }
  | { ok: false; error: string };

/**
 * Customer approves the current drawing. Transitions awaiting_customer_approval →
 * approved → awaiting_payment (state machine enforced), marks the drawing approved,
 * and creates a pending payment (manual/invoice) returning customer instructions.
 */
export async function approveDrawing(orderId: string, actor: OrderActor): Promise<ApprovalResult> {
  if (!supabaseAdmin) return { ok: false, error: 'Tjänsten är inte tillgänglig.' };
  const order = await loadOrder(orderId);
  if (!order) return { ok: false, error: 'Ordern hittades inte.' };
  if (order.status !== 'awaiting_customer_approval') {
    return { ok: false, error: 'Ordern väntar inte på godkännande.' };
  }

  try {
    assertTransition('awaiting_customer_approval', 'approved');
    await setStatus(order.id, 'approved');
    await logEvent(order.id, 'awaiting_customer_approval', 'approved', actor, 'Ritning godkänd av kund');

    const drawingId = await latestDrawingId(order.id);
    if (drawingId) {
      await supabaseAdmin.from('drawings').update({
        status: 'approved',
        approved_at: new Date().toISOString(),
        approved_by: order.customer_id,
      }).eq('id', drawingId);
    }

    assertTransition('approved', 'awaiting_payment');
    await setStatus(order.id, 'awaiting_payment');
    await logEvent(order.id, 'approved', 'awaiting_payment', { kind: 'system' }, 'Väntar på betalning');

    const provider = await getPaymentProviderFor(order.type);
    const res = await provider.createPayment(order.id, { amountOre: order.total_ore, orderNumber: order.order_number });

    return { ok: true, status: 'awaiting_payment', instructions: res.instructions };
  } catch {
    return { ok: false, error: 'Kunde inte godkänna ritningen.' };
  }
}

/**
 * Customer requests changes. Transitions awaiting_customer_approval → drawing_in_progress
 * and records the comment on the drawing + event.
 */
export async function requestDrawingChanges(
  orderId: string,
  actor: OrderActor,
  comment: string,
): Promise<ApprovalResult> {
  if (!supabaseAdmin) return { ok: false, error: 'Tjänsten är inte tillgänglig.' };
  const order = await loadOrder(orderId);
  if (!order) return { ok: false, error: 'Ordern hittades inte.' };
  if (order.status !== 'awaiting_customer_approval') {
    return { ok: false, error: 'Ordern väntar inte på godkännande.' };
  }

  try {
    assertTransition('awaiting_customer_approval', 'drawing_in_progress');
    await setStatus(order.id, 'drawing_in_progress');
    await logEvent(order.id, 'awaiting_customer_approval', 'drawing_in_progress', actor, `Ändringar begärda: ${comment}`.slice(0, 500));

    const drawingId = await latestDrawingId(order.id);
    if (drawingId) {
      await supabaseAdmin.from('drawings').update({ status: 'changes_requested', change_comment: comment.slice(0, 2000) }).eq('id', drawingId);
    }
    return { ok: true, status: 'drawing_in_progress' };
  } catch {
    return { ok: false, error: 'Kunde inte skicka begäran.' };
  }
}
