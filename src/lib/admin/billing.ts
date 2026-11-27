import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { deriveBillingStatus, type BillingStatus } from '@/lib/billing/billingStatus';
import { paymentMethodLabel, defaultMethodFor } from '@/lib/billing/paymentMethod';
import { oreToKronor } from '@/lib/money';

function stripeTestMode(): boolean {
  return (process.env.STRIPE_SECRET_KEY ?? '').startsWith('sk_test');
}
function stripeUrl(pi: string): string {
  return `https://dashboard.stripe.com/${stripeTestMode() ? 'test/' : ''}payments/${pi}`;
}

export interface BillingDocFilters {
  status?: string;   // billing status (unpaid|paid|overdue|refunded|partial) or 'all'
  method?: string;   // payment method or 'all'
  type?: string;     // private|business|all
  from?: string;     // YYYY-MM-DD
  to?: string;
  q?: string;
}

export interface BillingDoc {
  id: string;
  invoiceNumber: string;
  kind: string;
  orderNumber: string;
  orderId: string;
  customerName: string;
  customerType: string;
  createdAt: string;
  dueDate: string | null;
  totalOre: number;
  vatOre: number;
  method: string;
  methodLabel: string;
  status: BillingStatus;
  paidAt: string | null;
  stripeUrl: string | null;
}

interface PayInfo { provider: string; method: string; statuses: string[]; latestSucceededAt: string | null; stripePi: string; }

async function paymentInfoByOrder(orderIds: string[]): Promise<Map<string, PayInfo>> {
  const map = new Map<string, PayInfo>();
  if (!supabaseAdmin || orderIds.length === 0) return map;
  const { data } = await supabaseAdmin
    .from('payments')
    .select('order_id, provider, method, status, stripe_pi, created_at, updated_at')
    .in('order_id', orderIds)
    .order('created_at', { ascending: false });
  for (const p of (data ?? []) as { order_id: string; provider: string; method: string; status: string; stripe_pi: string; created_at: string; updated_at: string }[]) {
    const cur = map.get(p.order_id) ?? { provider: '', method: '', statuses: [], latestSucceededAt: null, stripePi: '' };
    if (!cur.provider) { cur.provider = p.provider; cur.method = p.method; } // newest row wins (ordered desc)
    cur.statuses.push(p.status);
    if (!cur.stripePi && p.stripe_pi) cur.stripePi = p.stripe_pi;
    if (p.status === 'succeeded' && !cur.latestSucceededAt) cur.latestSucceededAt = p.updated_at ?? p.created_at;
    map.set(p.order_id, cur);
  }
  return map;
}

async function partialRefundOrderIds(orderIds: string[]): Promise<Set<string>> {
  const set = new Set<string>();
  if (!supabaseAdmin || orderIds.length === 0) return set;
  const { data } = await supabaseAdmin.from('order_events').select('order_id, note').in('order_id', orderIds).ilike('note', 'Delåterbetalning%');
  for (const e of (data ?? []) as { order_id: string }[]) set.add(e.order_id);
  return set;
}

export async function listBillingDocuments(f: BillingDocFilters = {}): Promise<BillingDoc[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin
    .from('invoices')
    .select('id, invoice_number, kind, order_id, due_date, created_at, amount_total_ore, vat_ore, payment_method, paid_at, orders(order_number, type, status, customer_snapshot, placed_at)')
    .order('created_at', { ascending: false })
    .limit(1000);

  const rows = ((data ?? []) as unknown as {
    id: string; invoice_number: string; kind: string; order_id: string; due_date: string | null; created_at: string;
    amount_total_ore: number; vat_ore: number; payment_method: string; paid_at: string | null;
    orders: { order_number: string; type: string; status: string; customer_snapshot: { name?: string }; placed_at: string | null }[] | null;
  }[]);

  const orderIds = rows.map((r) => r.order_id);
  const [payByOrder, partials] = await Promise.all([paymentInfoByOrder(orderIds), partialRefundOrderIds(orderIds)]);

  let docs: BillingDoc[] = rows.map((r) => {
    const order = r.orders?.[0];
    const pay = payByOrder.get(r.order_id);
    const method = pay?.method || r.payment_method || defaultMethodFor(pay?.provider ?? '', order?.type ?? 'private');
    const status = deriveBillingStatus({
      orderStatus: order?.status ?? '',
      paymentStatuses: pay?.statuses ?? [],
      dueDate: r.due_date,
      refundedPartial: partials.has(r.order_id),
    });
    const paidAt = status === 'paid' ? (pay?.latestSucceededAt ?? r.paid_at) : null;
    return {
      id: r.id, invoiceNumber: r.invoice_number, kind: r.kind, orderNumber: order?.order_number ?? '', orderId: r.order_id,
      customerName: order?.customer_snapshot?.name ?? '', customerType: order?.type ?? 'private',
      createdAt: r.created_at, dueDate: r.due_date, totalOre: r.amount_total_ore, vatOre: r.vat_ore,
      method, methodLabel: paymentMethodLabel(method), status, paidAt,
      stripeUrl: pay?.stripePi ? stripeUrl(pay.stripePi) : null,
    };
  });

  // In-memory filters (dataset is small; keeps derived-status filtering correct).
  if (f.status && f.status !== 'all') docs = docs.filter((d) => d.status === f.status);
  if (f.method && f.method !== 'all') docs = docs.filter((d) => d.method === f.method);
  if (f.type && f.type !== 'all') docs = docs.filter((d) => d.customerType === f.type);
  if (f.from) docs = docs.filter((d) => d.createdAt.slice(0, 10) >= f.from!);
  if (f.to) docs = docs.filter((d) => d.createdAt.slice(0, 10) <= f.to!);
  const q = f.q?.trim().toLowerCase();
  if (q) docs = docs.filter((d) => d.customerName.toLowerCase().includes(q) || d.orderNumber.toLowerCase().includes(q) || d.invoiceNumber.toLowerCase().includes(q));
  return docs;
}

export interface BillingSummary { paidThisMonthOre: number; unpaidOre: number; overdueOre: number; refundedOre: number; }

export async function getBillingSummary(): Promise<BillingSummary> {
  const docs = await listBillingDocuments();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const s: BillingSummary = { paidThisMonthOre: 0, unpaidOre: 0, overdueOre: 0, refundedOre: 0 };
  for (const d of docs) {
    if (d.status === 'paid' && d.paidAt && new Date(d.paidAt).getTime() >= monthStart) s.paidThisMonthOre += d.totalOre;
    if (d.status === 'unpaid') s.unpaidOre += d.totalOre;
    if (d.status === 'overdue') s.overdueOre += d.totalOre;
    if (d.status === 'refunded' || d.status === 'partial') s.refundedOre += d.totalOre;
  }
  return s;
}

export interface PaymentAttempt {
  id: string;
  orderNumber: string;
  orderId: string;
  provider: string;
  method: string;
  methodLabel: string;
  status: string;
  amountOre: number;
  feeOre: number;
  stripePi: string;
  stripeUrl: string | null;
  createdAt: string;
}

export async function listPaymentAttempts(): Promise<PaymentAttempt[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin
    .from('payments')
    .select('id, order_id, provider, method, status, amount_ore, fee_ore, stripe_pi, created_at, orders(order_number, type)')
    .order('created_at', { ascending: false })
    .limit(500);
  return ((data ?? []) as unknown as {
    id: string; order_id: string; provider: string; method: string; status: string; amount_ore: number; fee_ore: number; stripe_pi: string; created_at: string;
    orders: { order_number: string; type: string }[] | null;
  }[]).map((p) => {
    const method = p.method || defaultMethodFor(p.provider, p.orders?.[0]?.type ?? 'private');
    return {
      id: p.id, orderNumber: p.orders?.[0]?.order_number ?? '', orderId: p.order_id, provider: p.provider,
      method, methodLabel: paymentMethodLabel(method), status: p.status, amountOre: p.amount_ore, feeOre: p.fee_ore,
      stripePi: p.stripe_pi, stripeUrl: p.stripe_pi ? stripeUrl(p.stripe_pi) : null, createdAt: p.created_at,
    };
  });
}

export interface OrderBilling {
  docId: string | null;
  invoiceNumber: string;
  kind: string;
  status: BillingStatus;
  dueDate: string | null;
  ocr: string;
  methodLabel: string;
  paidAt: string | null;
  stripeUrl: string | null;
}

/** Billing summary for a single order (for the order detail page). */
export async function getOrderBilling(orderId: string): Promise<OrderBilling | null> {
  const docs = await listBillingDocuments();
  const d = docs.find((x) => x.orderId === orderId);
  if (!d) return null;
  return { docId: d.id, invoiceNumber: d.invoiceNumber, kind: d.kind, status: d.status, dueDate: d.dueDate, ocr: '', methodLabel: d.methodLabel, paidAt: d.paidAt, stripeUrl: d.stripeUrl };
}

const kr2 = (ore: number) => oreToKronor(ore).toFixed(2).replace('.', ',');

/** CSV of documents for a period (semicolon, UTF-8 BOM, for Excel/bokföring). */
export async function buildBillingCsv(from?: string, to?: string): Promise<string> {
  const docs = await listBillingDocuments({ from, to });
  const header = ['Fakturanr', 'Typ', 'Order', 'Kund', 'Kundtyp', 'Datum', 'Förfallo', 'Betalsätt', 'Status', 'Betaldatum', 'Netto_kr', 'Moms_kr', 'Totalt_kr'];
  const lines = [header.join(';')];
  const STATUS: Record<string, string> = { unpaid: 'Obetald', paid: 'Betald', overdue: 'Förfallen', refunded: 'Återbetald', partial: 'Delvis återbetald' };
  for (const d of docs) {
    lines.push([
      d.invoiceNumber, d.kind === 'invoice' ? 'Faktura' : 'Kvitto', d.orderNumber, d.customerName,
      d.customerType === 'business' ? 'Företag' : 'Privat', d.createdAt.slice(0, 10), d.dueDate ?? '',
      d.methodLabel, STATUS[d.status], d.paidAt ? d.paidAt.slice(0, 10) : '',
      kr2(d.totalOre - d.vatOre), kr2(d.vatOre), kr2(d.totalOre),
    ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'));
  }
  return '﻿' + lines.join('\r\n');
}
