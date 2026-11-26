import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { ORDER_STATUS_LABEL_SV } from '@/lib/orders/labels';
import { formatKronor } from '@/lib/money';

export type TimelineKind = 'order' | 'quote' | 'interaction' | 'email';

export interface TimelineEntry {
  kind: TimelineKind;
  /** For interactions: note/call/email/meeting/follow_up. */
  subtype: string;
  title: string;
  subtitle: string;
  at: string;
  /** Present only for crm_interactions, so the UI can delete them. */
  interactionId?: string;
  followUpAt?: string | null;
}

export interface CustomerTimeline {
  email: string;
  name: string;
  entries: TimelineEntry[];
  openFollowUps: number;
}

const INTERACTION_LABEL: Record<string, string> = {
  note: 'Anteckning', call: 'Samtal', email: 'E-post', meeting: 'Möte', follow_up: 'Uppföljning',
};

/** Unified CRM timeline for a customer, keyed by e-mail (orders/quotes/e-mails) plus
 *  admin-logged interactions. Newest first. */
export async function getCustomerTimeline(customerId: string): Promise<CustomerTimeline | null> {
  if (!supabaseAdmin) return null;
  const { data: cust } = await supabaseAdmin.from('customers').select('email, full_name').eq('id', customerId).maybeSingle();
  const c = cust as { email: string; full_name: string } | null;
  if (!c) return null;
  const email = c.email;

  const [{ data: orders }, { data: quotes }, { data: interactions }, { data: emails }] = await Promise.all([
    supabaseAdmin.from('orders').select('order_number, status, total_ore, placed_at, created_at').ilike('customer_snapshot->>email', email).order('created_at', { ascending: false }).limit(100),
    supabaseAdmin.from('quotes').select('quote_number, kind, status, created_at').ilike('email', email).order('created_at', { ascending: false }).limit(100),
    supabaseAdmin.from('crm_interactions').select('id, type, body, follow_up_at, created_at').ilike('email', email).order('created_at', { ascending: false }).limit(200),
    supabaseAdmin.from('email_messages').select('subject, template_key, status, created_at').ilike('to_email', email).order('created_at', { ascending: false }).limit(100),
  ]);

  const entries: TimelineEntry[] = [];

  for (const o of (orders ?? []) as { order_number: string; status: string; total_ore: number; placed_at: string | null; created_at: string }[]) {
    entries.push({ kind: 'order', subtype: o.status, title: `Order ${o.order_number}`, subtitle: `${ORDER_STATUS_LABEL_SV[o.status as keyof typeof ORDER_STATUS_LABEL_SV] ?? o.status} · ${formatKronor(o.total_ore)}`, at: o.placed_at ?? o.created_at });
  }
  for (const q of (quotes ?? []) as { quote_number: string; kind: string; status: string; created_at: string }[]) {
    entries.push({ kind: 'quote', subtype: q.kind, title: `${q.kind === 'consultation' ? 'Rådgivning' : 'Offert'} ${q.quote_number}`, subtitle: q.status, at: q.created_at });
  }
  for (const i of (interactions ?? []) as { id: string; type: string; body: string; follow_up_at: string | null; created_at: string }[]) {
    entries.push({ kind: 'interaction', subtype: i.type, title: INTERACTION_LABEL[i.type] ?? i.type, subtitle: i.body, at: i.created_at, interactionId: i.id, followUpAt: i.follow_up_at });
  }
  for (const m of (emails ?? []) as { subject: string; template_key: string; status: string; created_at: string }[]) {
    entries.push({ kind: 'email', subtype: m.status, title: `E-post: ${m.subject}`, subtitle: `${m.status === 'sent' ? 'Skickad' : 'Misslyckad'}${m.template_key ? ` · ${m.template_key}` : ''}`, at: m.created_at });
  }

  entries.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const now = Date.now();
  const openFollowUps = entries.filter((e) => e.kind === 'interaction' && e.followUpAt && new Date(e.followUpAt).getTime() >= now).length;

  return { email, name: c.full_name, entries, openFollowUps };
}
