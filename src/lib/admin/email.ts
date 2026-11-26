import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

/** Known transactional templates: friendly Swedish label, available {{tokens}} and preview sample. */
export const TEMPLATE_META: Record<string, { label: string; tokens: string[]; sample: Record<string, string> }> = {
  order_received: { label: 'Orderbekräftelse (kund)', tokens: ['name', 'order_number'], sample: { name: 'Anna Andersson', order_number: 'SAK-2026-000123' } },
  payment_received: { label: 'Betalning mottagen (kund)', tokens: ['name', 'order_number'], sample: { name: 'Anna Andersson', order_number: 'SAK-2026-000123' } },
  drawing_ready: { label: 'Ritning klar för godkännande (kund)', tokens: ['name', 'order_number'], sample: { name: 'Anna Andersson', order_number: 'SAK-2026-000123' } },
  consultation_received: { label: 'Rådgivning mottagen (kund)', tokens: ['name', 'quote_number'], sample: { name: 'Anna Andersson', quote_number: 'OFF-2026-000045' } },
  consultation_confirm: { label: 'Bekräfta specifikation (kund)', tokens: ['name', 'quote_number', 'confirm_url'], sample: { name: 'Anna Andersson', quote_number: 'OFF-2026-000045', confirm_url: 'https://shop.sakerhetab.se/radgivning/bekrafta/abc' } },
  quote_sent: { label: 'Offert skickad (kund)', tokens: ['name', 'quote_number'], sample: { name: 'Anna Andersson', quote_number: 'OFF-2026-000045' } },
  admin_new_order: { label: 'Ny order (internt)', tokens: ['order_number'], sample: { order_number: 'SAK-2026-000123' } },
  admin_new_consultation: { label: 'Ny rådgivning (internt)', tokens: ['quote_number'], sample: { quote_number: 'OFF-2026-000045' } },
};

export interface EmailTemplateRow {
  key: string;
  label: string;
  subject: string;
  body: string;
  tokens: string[];
  sample: Record<string, string>;
  updatedAt: string | null;
}

/** All known templates, merged with any stored overrides (missing rows shown empty). */
export async function listTemplates(): Promise<EmailTemplateRow[]> {
  const stored = new Map<string, { subject: string; body: string; updated_at: string }>();
  if (supabaseAdmin) {
    const { data } = await supabaseAdmin.from('email_templates').select('key, subject, body, updated_at');
    for (const r of (data ?? []) as { key: string; subject: string; body: string; updated_at: string }[]) stored.set(r.key, r);
  }
  return Object.entries(TEMPLATE_META).map(([key, meta]) => {
    const s = stored.get(key);
    return { key, label: meta.label, subject: s?.subject ?? '', body: s?.body ?? '', tokens: meta.tokens, sample: meta.sample, updatedAt: s?.updated_at ?? null };
  });
}

export interface EmailLogRow {
  id: string;
  toEmail: string;
  subject: string;
  templateKey: string;
  provider: string;
  status: string;
  error: string;
  createdAt: string;
}

export async function listEmailLog(limit = 100): Promise<EmailLogRow[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin
    .from('email_messages')
    .select('id, to_email, subject, template_key, provider, status, error, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  return ((data ?? []) as { id: string; to_email: string; subject: string; template_key: string; provider: string; status: string; error: string; created_at: string }[]).map((r) => ({
    id: r.id, toEmail: r.to_email, subject: r.subject, templateKey: r.template_key, provider: r.provider, status: r.status, error: r.error, createdAt: r.created_at,
  }));
}
