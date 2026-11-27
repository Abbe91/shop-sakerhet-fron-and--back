import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import type { OrderStatus } from '@/lib/orders/stateMachine';
import { deriveBillingStatus, type BillingStatus } from '@/lib/billing/billingStatus';
import { paymentMethodLabel, defaultMethodFor } from '@/lib/billing/paymentMethod';

const PAID_STATUSES: OrderStatus[] = ['paid', 'in_production', 'ready_to_ship', 'shipped', 'delivered', 'completed'];
const ACTION_STATUSES: OrderStatus[] = ['awaiting_payment', 'in_production', 'ready_to_ship'];

export interface OverviewStats {
  revenueOre: number;
  orderCount: number;
  byStatus: Record<string, number>;
  needsAction: number;
  openQuotes: number;
  openConsultations: number;
  bankgiroMissing: boolean;
}

export async function getOverviewStats(): Promise<OverviewStats> {
  const empty: OverviewStats = { revenueOre: 0, orderCount: 0, byStatus: {}, needsAction: 0, openQuotes: 0, openConsultations: 0, bankgiroMissing: false };
  if (!supabaseAdmin) return empty;

  const { data: orders } = await supabaseAdmin.from('orders').select('status, total_ore');
  const rows = (orders ?? []) as { status: OrderStatus; total_ore: number }[];

  const byStatus: Record<string, number> = {};
  let revenueOre = 0;
  let needsAction = 0;
  for (const o of rows) {
    byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
    if (PAID_STATUSES.includes(o.status)) revenueOre += o.total_ore;
    if (ACTION_STATUSES.includes(o.status)) needsAction += 1;
  }

  const [{ count: openQuotes }, { count: openConsultations }, { data: company }] = await Promise.all([
    supabaseAdmin.from('quotes').select('id', { count: 'exact', head: true }).eq('kind', 'quote').eq('status', 'new'),
    supabaseAdmin.from('quotes').select('id', { count: 'exact', head: true }).eq('kind', 'consultation').in('status', ['new', 'contacted']),
    supabaseAdmin.from('settings').select('value').eq('key', 'company').maybeSingle(),
  ]);
  const bankgiroMissing = !((company as { value: { bankgiro?: string } } | null)?.value?.bankgiro);

  return { revenueOre, orderCount: rows.length, byStatus, needsAction, openQuotes: openQuotes ?? 0, openConsultations: openConsultations ?? 0, bankgiroMissing };
}

/** Lightweight counts for the sidebar badges (runs on every admin page). */
export async function getSidebarBadges(): Promise<{ orders: number; quotes: number }> {
  if (!supabaseAdmin) return { orders: 0, quotes: 0 };
  const [{ count: orders }, { count: quotes }] = await Promise.all([
    supabaseAdmin.from('orders').select('id', { count: 'exact', head: true }).in('status', ['awaiting_payment', 'in_production', 'ready_to_ship']),
    supabaseAdmin.from('quotes').select('id', { count: 'exact', head: true }).in('status', ['new', 'contacted']),
  ]);
  return { orders: orders ?? 0, quotes: quotes ?? 0 };
}

export interface AdminOrderSummary {
  orderNumber: string;
  status: OrderStatus;
  type: string;
  customerName: string;
  totalOre: number;
  placedAt: string | null;
  billingStatus: BillingStatus;
  methodLabel: string;
}

export async function listOrders(opts: { status?: string; q?: string } = {}): Promise<AdminOrderSummary[]> {
  if (!supabaseAdmin) return [];
  let query = supabaseAdmin
    .from('orders')
    .select('id, order_number, status, type, customer_snapshot, total_ore, placed_at, created_at')
    .order('created_at', { ascending: false })
    .limit(200);
  if (opts.status && opts.status !== 'all') query = query.eq('status', opts.status);
  if (opts.q) query = query.or(`order_number.ilike.%${opts.q}%,customer_snapshot->>email.ilike.%${opts.q}%`);

  const { data } = await query;
  const rows = (data ?? []) as { id: string; order_number: string; status: OrderStatus; type: string; customer_snapshot: { name?: string }; total_ore: number; placed_at: string | null }[];
  const ids = rows.map((r) => r.id);

  // Payment + due-date info for billing status/method.
  const payMap = new Map<string, { provider: string; method: string; statuses: string[] }>();
  const dueMap = new Map<string, string | null>();
  if (ids.length) {
    const [{ data: pays }, { data: invs }] = await Promise.all([
      supabaseAdmin.from('payments').select('order_id, provider, method, status, created_at').in('order_id', ids).order('created_at', { ascending: false }),
      supabaseAdmin.from('invoices').select('order_id, due_date').in('order_id', ids),
    ]);
    for (const p of (pays ?? []) as { order_id: string; provider: string; method: string; status: string }[]) {
      const cur = payMap.get(p.order_id) ?? { provider: '', method: '', statuses: [] };
      if (!cur.provider) { cur.provider = p.provider; cur.method = p.method; }
      cur.statuses.push(p.status);
      payMap.set(p.order_id, cur);
    }
    for (const i of (invs ?? []) as { order_id: string; due_date: string | null }[]) dueMap.set(i.order_id, i.due_date);
  }

  return rows.map((o) => {
    const pay = payMap.get(o.id);
    const method = pay?.method || defaultMethodFor(pay?.provider ?? '', o.type);
    return {
      orderNumber: o.order_number,
      status: o.status,
      type: o.type,
      customerName: o.customer_snapshot?.name ?? '',
      totalOre: o.total_ore,
      placedAt: o.placed_at,
      billingStatus: deriveBillingStatus({ orderStatus: o.status, paymentStatuses: pay?.statuses ?? [], dueDate: dueMap.get(o.id) ?? null }),
      methodLabel: paymentMethodLabel(method),
    };
  });
}

export interface AdminOrderDetail {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  type: string;
  customer: { name?: string; email?: string; phone?: string; company_name?: string; org_number?: string };
  deliveryAddress: Record<string, unknown>;
  subtotalOre: number;
  shippingOre: number;
  installationOre: number;
  discountOre: number;
  discountCode: string;
  vatOre: number;
  totalOre: number;
  adminNotes: string;
  reference: string;
  specConfirmedAt: string | null;
  placedAt: string | null;
  items: { modelCode: string; config: Record<string, unknown>; quantity: number; unitInclMomsOre: number; lineTotalOre: number }[];
  events: { fromStatus: string | null; toStatus: OrderStatus; actor: Record<string, unknown>; note: string; createdAt: string }[];
  payments: { provider: string; status: string; amountOre: number; createdAt: string }[];
}

export async function getAdminOrderDetail(orderNumber: string): Promise<AdminOrderDetail | null> {
  if (!supabaseAdmin) return null;
  const { data: order } = await supabaseAdmin
    .from('orders')
    .select('id, order_number, status, type, customer_snapshot, delivery_address, subtotal_ore, shipping_ore, installation_ore, discount_ore, discount_code, vat_ore, total_ore, admin_notes, reference, spec_confirmed_at, placed_at')
    .eq('order_number', orderNumber)
    .maybeSingle();
  if (!order) return null;
  const o = order as Record<string, unknown> & { id: string };

  const [{ data: items }, { data: events }, { data: payments }] = await Promise.all([
    supabaseAdmin.from('order_items').select('model_code, config, quantity, unit_incl_moms_ore, line_total_ore').eq('order_id', o.id),
    supabaseAdmin.from('order_events').select('from_status, to_status, actor, note, created_at').eq('order_id', o.id).order('created_at'),
    supabaseAdmin.from('payments').select('provider, status, amount_ore, created_at').eq('order_id', o.id).order('created_at'),
  ]);

  return {
    id: o.id,
    orderNumber: o.order_number as string,
    status: o.status as OrderStatus,
    type: o.type as string,
    customer: (o.customer_snapshot as AdminOrderDetail['customer']) ?? {},
    deliveryAddress: (o.delivery_address as Record<string, unknown>) ?? {},
    subtotalOre: o.subtotal_ore as number,
    shippingOre: o.shipping_ore as number,
    installationOre: o.installation_ore as number,
    discountOre: o.discount_ore as number,
    discountCode: o.discount_code as string,
    vatOre: o.vat_ore as number,
    totalOre: o.total_ore as number,
    adminNotes: (o.admin_notes as string) ?? '',
    reference: (o.reference as string) ?? '',
    specConfirmedAt: (o.spec_confirmed_at as string | null) ?? null,
    placedAt: (o.placed_at as string | null) ?? null,
    items: ((items ?? []) as { model_code: string; config: Record<string, unknown>; quantity: number; unit_incl_moms_ore: number; line_total_ore: number }[]).map((i) => ({
      modelCode: i.model_code, config: i.config, quantity: i.quantity, unitInclMomsOre: i.unit_incl_moms_ore, lineTotalOre: i.line_total_ore,
    })),
    events: ((events ?? []) as { from_status: string | null; to_status: OrderStatus; actor: Record<string, unknown>; note: string; created_at: string }[]).map((e) => ({
      fromStatus: e.from_status, toStatus: e.to_status, actor: e.actor, note: e.note, createdAt: e.created_at,
    })),
    payments: ((payments ?? []) as { provider: string; status: string; amount_ore: number; created_at: string }[]).map((p) => ({
      provider: p.provider, status: p.status, amountOre: p.amount_ore, createdAt: p.created_at,
    })),
  };
}
