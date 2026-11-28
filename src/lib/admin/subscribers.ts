import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { matchesSegment, type SegmentCriteria, type ContactProjection } from '@/lib/marketing/segment';

export interface SubscriberRow {
  id: string;
  email: string;
  name: string;
  consentStatus: string;
  consentSource: string;
  consentAt: string | null;
  softOptin: boolean;
  suppressed: boolean;
  tags: string[];
  type: string;
  city: string;
  postcode: string;
  ordersCount: number;
  lastOrderAt: string | null;
  hasConsultation: boolean;
  unsubscribeToken: string;
}

export interface SubscriberFilters { status?: string; type?: string; source?: string; q?: string; criteria?: SegmentCriteria }

export function toProjection(r: SubscriberRow): ContactProjection {
  return {
    consentStatus: r.consentStatus, suppressed: r.suppressed, softOptin: r.softOptin, type: r.type,
    postcode: r.postcode, tags: r.tags, ordersCount: r.ordersCount, lastOrderAt: r.lastOrderAt, hasConsultation: r.hasConsultation,
  };
}

/** All marketing contacts, enriched with order counts + consultation flag (by e-mail, like Kunder). */
export async function listSubscribers(f: SubscriberFilters = {}): Promise<SubscriberRow[]> {
  if (!supabaseAdmin) return [];

  const { data } = await supabaseAdmin
    .from('marketing_contacts')
    .select('id, email, name, consent_status, consent_source, consent_at, soft_optin, suppressed, tags, city, postcode, unsubscribe_token')
    .order('created_at', { ascending: false })
    .limit(5000);
  const contacts = (data ?? []) as { id: string; email: string; name: string; consent_status: string; consent_source: string; consent_at: string | null; soft_optin: boolean; suppressed: boolean; tags: string[]; city: string; postcode: string; unsubscribe_token: string }[];

  // Order stats + customer type, and consultation flag, per e-mail.
  const [{ data: orders }, { data: consults }] = await Promise.all([
    supabaseAdmin.from('orders').select('customer_snapshot, type, placed_at, created_at').limit(5000),
    supabaseAdmin.from('quotes').select('email').eq('kind', 'consultation').limit(5000),
  ]);
  const stats = new Map<string, { count: number; last: string | null; type: string }>();
  for (const o of (orders ?? []) as { customer_snapshot: { email?: string } | null; type: string; placed_at: string | null; created_at: string }[]) {
    const email = (o.customer_snapshot?.email ?? '').toLowerCase();
    if (!email) continue;
    const when = o.placed_at ?? o.created_at;
    const cur = stats.get(email) ?? { count: 0, last: null, type: o.type };
    cur.count += 1;
    if (!cur.last || (when && when > cur.last)) cur.last = when;
    stats.set(email, cur);
  }
  const consultEmails = new Set(((consults ?? []) as { email: string }[]).map((c) => c.email.toLowerCase()));

  let rows: SubscriberRow[] = contacts.map((c) => {
    const key = c.email.toLowerCase();
    const s = stats.get(key);
    return {
      id: c.id, email: c.email, name: c.name, consentStatus: c.consent_status, consentSource: c.consent_source,
      consentAt: c.consent_at, softOptin: c.soft_optin, suppressed: c.suppressed, tags: c.tags ?? [],
      type: s?.type ?? 'private', city: c.city, postcode: c.postcode,
      ordersCount: s?.count ?? 0, lastOrderAt: s?.last ?? null, hasConsultation: consultEmails.has(key),
      unsubscribeToken: c.unsubscribe_token,
    };
  });

  if (f.criteria) rows = rows.filter((r) => matchesSegment(toProjection(r), f.criteria!));
  if (f.status && f.status !== 'all') rows = rows.filter((r) => r.consentStatus === f.status);
  if (f.type && f.type !== 'all') rows = rows.filter((r) => r.type === f.type);
  if (f.source && f.source !== 'all') rows = rows.filter((r) => r.consentSource === f.source);
  const q = f.q?.trim().toLowerCase();
  if (q) rows = rows.filter((r) => r.email.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || r.tags.some((t) => t.toLowerCase().includes(q)));
  return rows;
}

export interface SubscriberCounts { subscribed: number; pending: number; unsubscribed: number; suppressed: number; total: number }

export async function getSubscriberCounts(): Promise<SubscriberCounts> {
  const empty = { subscribed: 0, pending: 0, unsubscribed: 0, suppressed: 0, total: 0 };
  if (!supabaseAdmin) return empty;
  const { data } = await supabaseAdmin.from('marketing_contacts').select('consent_status, suppressed');
  const rows = (data ?? []) as { consent_status: string; suppressed: boolean }[];
  const c = { ...empty, total: rows.length };
  for (const r of rows) {
    if (r.suppressed) c.suppressed += 1;
    if (r.consent_status === 'subscribed') c.subscribed += 1;
    else if (r.consent_status === 'pending') c.pending += 1;
    else if (r.consent_status === 'unsubscribed') c.unsubscribed += 1;
  }
  return c;
}

/** CSV of all subscribers (admin export). */
export async function buildSubscribersCsv(): Promise<string> {
  const rows = await listSubscribers();
  const header = ['E-post', 'Namn', 'Status', 'Källa', 'Datum', 'Mjuk_optin', 'Spärrad', 'Taggar', 'Kundtyp', 'Ort', 'Postnr', 'Antal_ordrar', 'Senaste_order'];
  const lines = [header.join(';')];
  for (const r of rows) {
    lines.push([r.email, r.name, r.consentStatus, r.consentSource, r.consentAt?.slice(0, 10) ?? '', r.softOptin ? 'ja' : 'nej', r.suppressed ? 'ja' : 'nej', r.tags.join(', '), r.type, r.city, r.postcode, String(r.ordersCount), r.lastOrderAt?.slice(0, 10) ?? '']
      .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'));
  }
  return '﻿' + lines.join('\r\n');
}
