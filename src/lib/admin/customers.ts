import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

export interface CustomerRow {
  id: string;
  type: 'private' | 'business';
  name: string;
  email: string;
  phone: string;
  companyName: string;
  orgNumber: string;
  invoiceEnabled: boolean;
  orderCount: number;
  totalSpentOre: number;
  lastOrderAt: string | null;
}

interface OrderStat {
  count: number;
  totalOre: number;
  last: string | null;
}

/** Orders that represent real spend (exclude drafts and cancelled). */
const COUNTED_STATUSES = new Set(['cancelled', 'draft']);

/** Aggregate order stats keyed by lower-cased customer e-mail. */
async function orderStatsByEmail(): Promise<Map<string, OrderStat>> {
  const map = new Map<string, OrderStat>();
  if (!supabaseAdmin) return map;
  const { data } = await supabaseAdmin
    .from('orders')
    .select('customer_snapshot, total_ore, status, placed_at, created_at')
    .limit(2000);
  for (const o of (data ?? []) as { customer_snapshot: { email?: string } | null; total_ore: number; status: string; placed_at: string | null; created_at: string }[]) {
    const email = (o.customer_snapshot?.email ?? '').toLowerCase();
    if (!email) continue;
    const when = o.placed_at ?? o.created_at;
    const cur = map.get(email) ?? { count: 0, totalOre: 0, last: null };
    cur.count += 1;
    if (!COUNTED_STATUSES.has(o.status)) cur.totalOre += o.total_ore;
    if (!cur.last || (when && when > cur.last)) cur.last = when;
    map.set(email, cur);
  }
  return map;
}

/**
 * Customers deduped by e-mail (every checkout inserts a guest `customers` row, so the
 * same person can have several). We keep the most recent row per e-mail as canonical and
 * attach aggregated order stats.
 */
export async function listCustomers(opts: { type?: string; q?: string } = {}): Promise<CustomerRow[]> {
  if (!supabaseAdmin) return [];
  let query = supabaseAdmin
    .from('customers')
    .select('id, type, full_name, email, phone, company_name, org_number, invoice_enabled, created_at')
    .order('created_at', { ascending: false })
    .limit(2000);
  if (opts.type === 'private' || opts.type === 'business') query = query.eq('type', opts.type);
  const { data } = await query;
  const stats = await orderStatsByEmail();

  const rows = (data ?? []) as { id: string; type: 'private' | 'business'; full_name: string; email: string; phone: string; company_name: string; org_number: string; invoice_enabled: boolean; created_at: string }[];

  // Dedupe: first row per e-mail wins (query is newest-first → canonical = latest).
  const byEmail = new Map<string, CustomerRow>();
  for (const c of rows) {
    const key = c.email.toLowerCase();
    if (byEmail.has(key)) continue;
    const s = stats.get(key);
    byEmail.set(key, {
      id: c.id, type: c.type, name: c.full_name, email: c.email, phone: c.phone,
      companyName: c.company_name, orgNumber: c.org_number, invoiceEnabled: c.invoice_enabled,
      orderCount: s?.count ?? 0, totalSpentOre: s?.totalOre ?? 0, lastOrderAt: s?.last ?? null,
    });
  }

  let out = [...byEmail.values()];
  const q = opts.q?.trim().toLowerCase();
  if (q) out = out.filter((c) => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.companyName.toLowerCase().includes(q) || c.orgNumber.includes(q));
  out.sort((a, b) => (b.lastOrderAt ?? '').localeCompare(a.lastOrderAt ?? ''));
  return out;
}

export interface CustomerOrder {
  orderNumber: string;
  status: string;
  type: string;
  totalOre: number;
  placedAt: string | null;
}

export interface CustomerDetail {
  id: string;
  type: 'private' | 'business';
  name: string;
  email: string;
  phone: string;
  companyName: string;
  orgNumber: string;
  vatNumber: string;
  invoiceEnabled: boolean;
  invoiceTermsDays: number;
  adminNotes: string;
  createdAt: string;
  orders: CustomerOrder[];
  totalSpentOre: number;
}

export async function getCustomerDetail(id: string): Promise<CustomerDetail | null> {
  if (!supabaseAdmin) return null;
  const { data } = await supabaseAdmin
    .from('customers')
    .select('id, type, full_name, email, phone, company_name, org_number, vat_number, invoice_enabled, invoice_terms_days, admin_notes, created_at')
    .eq('id', id)
    .maybeSingle();
  if (!data) return null;
  const c = data as { id: string; type: 'private' | 'business'; full_name: string; email: string; phone: string; company_name: string; org_number: string; vat_number: string; invoice_enabled: boolean; invoice_terms_days: number; admin_notes: string; created_at: string };

  // Full order history for this person is keyed by e-mail (duplicate customer rows share it).
  const { data: ord } = await supabaseAdmin
    .from('orders')
    .select('order_number, status, type, total_ore, placed_at, created_at')
    .ilike('customer_snapshot->>email', c.email)
    .order('created_at', { ascending: false })
    .limit(200);
  const orders: CustomerOrder[] = ((ord ?? []) as { order_number: string; status: string; type: string; total_ore: number; placed_at: string | null; created_at: string }[]).map((o) => ({
    orderNumber: o.order_number, status: o.status, type: o.type, totalOre: o.total_ore, placedAt: o.placed_at ?? o.created_at,
  }));
  const totalSpentOre = orders.filter((o) => !COUNTED_STATUSES.has(o.status)).reduce((s, o) => s + o.totalOre, 0);

  return {
    id: c.id, type: c.type, name: c.full_name, email: c.email, phone: c.phone,
    companyName: c.company_name, orgNumber: c.org_number, vatNumber: c.vat_number,
    invoiceEnabled: c.invoice_enabled, invoiceTermsDays: c.invoice_terms_days, adminNotes: c.admin_notes,
    createdAt: c.created_at, orders, totalSpentOre,
  };
}
