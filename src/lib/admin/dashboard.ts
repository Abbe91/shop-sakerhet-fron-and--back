import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { getProductionBoard } from './production';
import type { OrderStatus } from '@/lib/orders/stateMachine';
import { ORDER_STATUS_LABEL_SV } from '@/lib/orders/labels';
import type { ActivityColor } from '@/components/admin/ui/ActivityList';

const PAID_STATUSES: OrderStatus[] = ['paid', 'in_production', 'ready_to_ship', 'shipped', 'delivered', 'completed'];
const ACTION_STATUSES: OrderStatus[] = ['awaiting_payment', 'in_production', 'ready_to_ship'];

export type ActivityKind = 'order' | 'payment' | 'production' | 'shipping' | 'quote' | 'cancel';

export interface DashboardActivity {
  kind: ActivityKind;
  color: ActivityColor;
  title: string;
  subtitle: string;
  at: string;
}

export interface TopModel {
  code: string;
  revenueOre: number;
  units: number;
  sharePct: number;
}

export interface DashboardData {
  salesThisMonthOre: number;
  salesDeltaPct: number | null;
  ordersToHandle: number;
  ordersTodayDelta: number;
  newLeadsThisWeek: number;
  newConsultations: number;
  newQuotes: number;
  inProduction: number;
  nearestDeadline: string | null;
  paidSharePct: number;
  inTimeSharePct: number;
  b2bSharePct: number;
  avgOrderValueOre: number;
  activity: DashboardActivity[];
  topModels: TopModel[];
  bankgiroMissing: boolean;
}

const EMPTY: DashboardData = {
  salesThisMonthOre: 0, salesDeltaPct: null, ordersToHandle: 0, ordersTodayDelta: 0,
  newLeadsThisWeek: 0, newConsultations: 0, newQuotes: 0, inProduction: 0, nearestDeadline: null,
  paidSharePct: 0, inTimeSharePct: 100, b2bSharePct: 0, avgOrderValueOre: 0, activity: [], topModels: [], bankgiroMissing: false,
};

export async function getDashboardData(): Promise<DashboardData> {
  if (!supabaseAdmin) return EMPTY;

  const now = new Date();
  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 86_400_000;
  const weekAgo = now.getTime() - 7 * 86_400_000;

  const [{ data: orders }, { data: items }, { data: quotes }, { data: events }, { data: payments }, { data: company }, board] = await Promise.all([
    supabaseAdmin.from('orders').select('id, order_number, status, type, total_ore, placed_at, created_at').order('created_at', { ascending: false }).limit(5000),
    supabaseAdmin.from('order_items').select('model_code, line_total_ore, quantity').limit(5000),
    supabaseAdmin.from('quotes').select('quote_number, kind, name, created_at').order('created_at', { ascending: false }).limit(50),
    supabaseAdmin.from('order_events').select('order_id, to_status, created_at').order('created_at', { ascending: false }).limit(40),
    supabaseAdmin.from('payments').select('order_id, provider, status, amount_ore, created_at').eq('status', 'succeeded').order('created_at', { ascending: false }).limit(20),
    supabaseAdmin.from('settings').select('value').eq('key', 'company').maybeSingle(),
    getProductionBoard(),
  ]);

  const orderRows = (orders ?? []) as { id: string; order_number: string; status: OrderStatus; type: string; total_ore: number; placed_at: string | null; created_at: string }[];
  const numberById = new Map(orderRows.map((o) => [o.id, o.order_number]));

  let salesThisMonthOre = 0;
  let salesLastMonthOre = 0;
  let ordersToHandle = 0;
  let placedToday = 0;
  let placedYesterday = 0;
  let inProduction = 0;
  let paidCount = 0;
  let paidRevenueOre = 0;
  let businessCount = 0;

  for (const o of orderRows) {
    const when = o.placed_at ?? o.created_at;
    const t = new Date(when).getTime();
    const paid = PAID_STATUSES.includes(o.status);
    if (paid) { paidCount += 1; paidRevenueOre += o.total_ore; }
    if (paid && t >= startOfThisMonth) salesThisMonthOre += o.total_ore;
    else if (paid && t >= startOfLastMonth && t < startOfThisMonth) salesLastMonthOre += o.total_ore;
    if (ACTION_STATUSES.includes(o.status)) ordersToHandle += 1;
    if (o.status === 'in_production') inProduction += 1;
    if (o.type === 'business') businessCount += 1;
    if (t >= todayStart) placedToday += 1;
    else if (t >= yesterdayStart && t < todayStart) placedYesterday += 1;
  }

  const total = orderRows.length;
  const salesDeltaPct = salesLastMonthOre > 0
    ? Math.round(((salesThisMonthOre - salesLastMonthOre) / salesLastMonthOre) * 100)
    : salesThisMonthOre > 0 ? 100 : null;

  // Top models by revenue across all order items.
  const modelAgg = new Map<string, { revenueOre: number; units: number }>();
  let modelRevenueTotal = 0;
  for (const it of (items ?? []) as { model_code: string; line_total_ore: number; quantity: number }[]) {
    const cur = modelAgg.get(it.model_code) ?? { revenueOre: 0, units: 0 };
    cur.revenueOre += it.line_total_ore;
    cur.units += it.quantity;
    modelAgg.set(it.model_code, cur);
    modelRevenueTotal += it.line_total_ore;
  }
  const topModels: TopModel[] = [...modelAgg.entries()]
    .map(([code, v]) => ({ code, revenueOre: v.revenueOre, units: v.units, sharePct: modelRevenueTotal > 0 ? (v.revenueOre / modelRevenueTotal) * 100 : 0 }))
    .sort((a, b) => b.revenueOre - a.revenueOre)
    .slice(0, 5);

  // Quick stats.
  const activeCards = board.columns.flatMap((c) => c.cards);
  const overdue = activeCards.filter((c) => c.overdue).length;
  const paidSharePct = total > 0 ? (paidCount / total) * 100 : 0;
  const inTimeSharePct = activeCards.length > 0 ? ((activeCards.length - overdue) / activeCards.length) * 100 : 100;
  const b2bSharePct = total > 0 ? (businessCount / total) * 100 : 0;
  const avgOrderValueOre = paidCount > 0 ? Math.round(paidRevenueOre / paidCount) : 0;

  // Leads this week.
  const quoteRows = (quotes ?? []) as { quote_number: string; kind: string; name: string; created_at: string }[];
  const weekLeads = quoteRows.filter((q) => new Date(q.created_at).getTime() >= weekAgo);
  const newConsultations = weekLeads.filter((q) => q.kind === 'consultation').length;
  const newQuotes = weekLeads.filter((q) => q.kind !== 'consultation').length;

  // Nearest production deadline.
  let nearestDeadline: string | null = null;
  const deadlines = activeCards.map((c) => c.deadline).filter((d): d is string => !!d).sort();
  if (deadlines.length > 0) nearestDeadline = deadlines[0].slice(0, 10);

  // Activity feed — merge meaningful order events, payments and new leads.
  const activity: DashboardActivity[] = [];
  for (const e of (events ?? []) as { order_id: string; to_status: OrderStatus; created_at: string }[]) {
    const num = numberById.get(e.order_id) ?? '';
    const s = e.to_status;
    if (s === 'placed') activity.push({ kind: 'order', color: 'blue', title: `Ny order ${num}`, subtitle: 'Lagd via webbshoppen', at: e.created_at });
    else if (s === 'in_production') activity.push({ kind: 'production', color: 'purple', title: `I produktion ${num}`, subtitle: ORDER_STATUS_LABEL_SV[s], at: e.created_at });
    else if (s === 'ready_to_ship' || s === 'shipped' || s === 'delivered') activity.push({ kind: 'shipping', color: 'blue', title: `${ORDER_STATUS_LABEL_SV[s]} ${num}`, subtitle: 'Status uppdaterad', at: e.created_at });
    else if (s === 'cancelled' || s === 'refunded') activity.push({ kind: 'cancel', color: 'red', title: `${ORDER_STATUS_LABEL_SV[s]} ${num}`, subtitle: 'Status uppdaterad', at: e.created_at });
  }
  for (const p of (payments ?? []) as { order_id: string; provider: string; amount_ore: number; created_at: string }[]) {
    const num = numberById.get(p.order_id) ?? '';
    activity.push({ kind: 'payment', color: 'green', title: `Betalning mottagen ${num}`, subtitle: p.provider, at: p.created_at });
  }
  for (const q of quoteRows.slice(0, 10)) {
    activity.push({ kind: 'quote', color: 'amber', title: q.kind === 'consultation' ? `Ny rådgivning — ${q.name}` : `Ny offert — ${q.name}`, subtitle: q.quote_number, at: q.created_at });
  }
  activity.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const bankgiroMissing = !((company as { value: { bankgiro?: string } } | null)?.value?.bankgiro);

  return {
    salesThisMonthOre, salesDeltaPct, ordersToHandle, ordersTodayDelta: placedToday - placedYesterday,
    newLeadsThisWeek: weekLeads.length, newConsultations, newQuotes, inProduction, nearestDeadline,
    paidSharePct, inTimeSharePct, b2bSharePct, avgOrderValueOre,
    activity: activity.slice(0, 7), topModels, bankgiroMissing,
  };
}
