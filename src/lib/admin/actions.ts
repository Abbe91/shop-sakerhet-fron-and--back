'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser } from './auth';
import { canTransition, isOrderStatus, type OrderStatus } from '@/lib/orders/stateMachine';

type Result = { ok: true } | { ok: false; error: string };

async function loadOrder(orderId: string) {
  const { data } = await supabaseAdmin!.from('orders').select('id, order_number, status, admin_notes').eq('id', orderId).maybeSingle();
  return data as { id: string; order_number: string; status: OrderStatus; admin_notes: string } | null;
}

/** Change an order's status — state-machine enforced, logged to order_events. */
export async function changeOrderStatus(orderId: string, to: string, note = ''): Promise<Result> {
  const admin = await getAdminUser();
  if (!admin || !supabaseAdmin) return { ok: false, error: 'Behörighet saknas.' };
  if (!isOrderStatus(to)) return { ok: false, error: 'Ogiltig status.' };

  const order = await loadOrder(orderId);
  if (!order) return { ok: false, error: 'Ordern hittades inte.' };
  if (!canTransition(order.status, to)) return { ok: false, error: `Övergång ${order.status} → ${to} tillåts inte.` };

  await supabaseAdmin.from('orders').update({ status: to }).eq('id', orderId);
  await supabaseAdmin.from('order_events').insert({
    order_id: orderId, from_status: order.status, to_status: to,
    actor: { kind: 'admin', id: admin.id }, note: note.slice(0, 500),
  });
  revalidatePath(`/admin/orders/${order.order_number}`);
  return { ok: true };
}

/** Manually mark an order paid (bank transfer / Swish / cash): → paid → in_production. */
export async function markOrderPaidManual(orderId: string, note = 'Betalning registrerad manuellt'): Promise<Result> {
  const admin = await getAdminUser();
  if (!admin || !supabaseAdmin) return { ok: false, error: 'Behörighet saknas.' };

  const order = await loadOrder(orderId);
  if (!order) return { ok: false, error: 'Ordern hittades inte.' };
  if (!['awaiting_payment', 'invoiced'].includes(order.status)) {
    return { ok: false, error: 'Ordern väntar inte på betalning.' };
  }
  const actor = { kind: 'admin' as const, id: admin.id };

  await supabaseAdmin.from('orders').update({ status: 'paid' }).eq('id', orderId);
  await supabaseAdmin.from('order_events').insert({ order_id: orderId, from_status: order.status, to_status: 'paid', actor, note: note.slice(0, 500) });
  await supabaseAdmin.from('orders').update({ status: 'in_production' }).eq('id', orderId);
  await supabaseAdmin.from('order_events').insert({ order_id: orderId, from_status: 'paid', to_status: 'in_production', actor, note: 'Skickad till produktion' });
  await supabaseAdmin.from('payments').update({ status: 'succeeded' }).eq('order_id', orderId).eq('status', 'pending');

  revalidatePath(`/admin/orders/${order.order_number}`);
  return { ok: true };
}

/** Append an internal admin note to the order. */
export async function addOrderNote(orderId: string, note: string): Promise<Result> {
  const admin = await getAdminUser();
  if (!admin || !supabaseAdmin) return { ok: false, error: 'Behörighet saknas.' };
  if (!note.trim()) return { ok: false, error: 'Tom anteckning.' };

  const order = await loadOrder(orderId);
  if (!order) return { ok: false, error: 'Ordern hittades inte.' };

  const stamp = `[${new Date().toLocaleString('sv-SE')} ${admin.email}] ${note.trim()}`;
  const updated = order.admin_notes ? `${order.admin_notes}\n${stamp}` : stamp;
  await supabaseAdmin.from('orders').update({ admin_notes: updated.slice(0, 10000) }).eq('id', orderId);
  revalidatePath(`/admin/orders/${order.order_number}`);
  return { ok: true };
}
