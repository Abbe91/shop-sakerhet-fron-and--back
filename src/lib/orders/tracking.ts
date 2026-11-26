import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import type { OrderStatus } from './stateMachine';

export interface OrderEventView {
  toStatus: OrderStatus;
  note: string;
  createdAt: string;
}

export interface OrderItemView {
  modelCode: string;
  config: Record<string, unknown>;
  quantity: number;
  unitInclMomsOre: number;
  lineTotalOre: number;
}

export interface OrderView {
  orderNumber: string;
  status: OrderStatus;
  type: string;
  placedAt: string | null;
  customerName: string;
  paymentProvider: string;
  subtotalOre: number;
  shippingOre: number;
  installationOre: number;
  discountOre: number;
  discountCode: string;
  vatOre: number;
  totalOre: number;
  items: OrderItemView[];
  events: OrderEventView[];
}

/**
 * Look up an order for tracking without an account: order number + the email it was
 * placed with (case-insensitive). Returns null if either doesn't match. Service-role
 * read, so it works for guest orders; the email acts as the shared secret.
 */
export async function getOrderForTracking(orderNumber: string, email: string): Promise<OrderView | null> {
  if (!supabaseAdmin) return null;

  const { data: order } = await supabaseAdmin
    .from('orders')
    .select(
      'id, order_number, status, type, placed_at, customer_snapshot, subtotal_ore, shipping_ore, installation_ore, discount_ore, discount_code, vat_ore, total_ore',
    )
    .eq('order_number', orderNumber.trim())
    .maybeSingle();

  if (!order) return null;
  const o = order as {
    id: string;
    order_number: string;
    status: OrderStatus;
    type: string;
    placed_at: string | null;
    customer_snapshot: { name?: string; email?: string };
    subtotal_ore: number;
    shipping_ore: number;
    installation_ore: number;
    discount_ore: number;
    discount_code: string;
    vat_ore: number;
    total_ore: number;
  };

  const snapshotEmail = (o.customer_snapshot?.email ?? '').toLowerCase();
  if (snapshotEmail !== email.trim().toLowerCase()) return null;

  const [{ data: items }, { data: events }, { data: paymentRow }] = await Promise.all([
    supabaseAdmin
      .from('order_items')
      .select('model_code, config, quantity, unit_incl_moms_ore, line_total_ore')
      .eq('order_id', o.id),
    supabaseAdmin
      .from('order_events')
      .select('to_status, note, created_at')
      .eq('order_id', o.id)
      .order('created_at'),
    supabaseAdmin
      .from('payments')
      .select('provider')
      .eq('order_id', o.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const paymentProvider = (paymentRow as { provider: string } | null)?.provider ?? (o.type === 'business' ? 'invoice' : 'manual');

  return {
    orderNumber: o.order_number,
    status: o.status,
    type: o.type,
    placedAt: o.placed_at,
    customerName: o.customer_snapshot?.name ?? '',
    paymentProvider,
    subtotalOre: o.subtotal_ore,
    shippingOre: o.shipping_ore,
    installationOre: o.installation_ore,
    discountOre: o.discount_ore,
    discountCode: o.discount_code,
    vatOre: o.vat_ore,
    totalOre: o.total_ore,
    items: ((items ?? []) as {
      model_code: string;
      config: Record<string, unknown>;
      quantity: number;
      unit_incl_moms_ore: number;
      line_total_ore: number;
    }[]).map((i) => ({
      modelCode: i.model_code,
      config: i.config,
      quantity: i.quantity,
      unitInclMomsOre: i.unit_incl_moms_ore,
      lineTotalOre: i.line_total_ore,
    })),
    events: ((events ?? []) as { to_status: OrderStatus; note: string; created_at: string }[]).map((e) => ({
      toStatus: e.to_status,
      note: e.note,
      createdAt: e.created_at,
    })),
  };
}
