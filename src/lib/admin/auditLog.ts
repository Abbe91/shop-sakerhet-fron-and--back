import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

/** Human-readable Swedish labels for audit actions (fallback = raw action). */
export const ACTION_LABEL: Record<string, string> = {
  'pricing.settings': 'Prisinställningar ändrade',
  'pricing.thickness': 'Stålpris (tjocklek) ändrat',
  'pricing.extra': 'Tilläggspris ändrat',
  'pricing.extra_active': 'Tillägg aktiverat/avaktiverat',
  'order.sync_payment': 'Betalning synkad med Stripe',
  'order.mark_paid': 'Markerad som betald (manuellt)',
  'order.refund': 'Återbetalning',
  'billing.backfill': 'Dokument backfyllda',
  'invoice.create': 'Faktura skapad',
  'invoice.status': 'Fakturastatus ändrad',
  'quote.set_price': 'Offertpris satt',
  'quote.update_spec': 'Offertspecifikation ändrad',
  'quote.change_status': 'Offertstatus ändrad',
  'quote.send': 'Offert skickad',
  'quote.send_confirm_link': 'Bekräftelselänk skickad',
  'quote.payment_request': 'Betalningsförfrågan skickad',
  'quote.convert': 'Offert konverterad till order',
  'customer.set_notes': 'Kundanteckningar ändrade',
  'customer.set_invoicing': 'Fakturavillkor ändrade',
  'shipping.rule_create': 'Fraktregel skapad',
  'shipping.rule_update': 'Fraktregel ändrad',
  'shipping.rule_delete': 'Fraktregel borttagen',
  'discount.create': 'Rabattkod skapad',
  'discount.update': 'Rabattkod ändrad',
  'discount.delete': 'Rabattkod borttagen',
  'email.template_save': 'E-postmall sparad',
  'email.test_send': 'Testutskick skickat',
  'media.upload': 'Media uppladdad',
  'media.update_alt': 'Alt-text ändrad',
  'media.delete': 'Media borttagen',
  'crm.log_interaction': 'CRM-aktivitet loggad',
  'crm.delete_interaction': 'CRM-aktivitet borttagen',
  'crm.send_email': 'E-post skickad till kund',
  'settings.company': 'Företagsuppgifter ändrade',
  'settings.installation': 'Monteringsinställningar ändrade',
  'marketing.soft_optin': 'Mjuk opt-in ändrad',
  'marketing.unsubscribe': 'Kontakt avregistrerad',
  'marketing.suppress': 'Kontakt spärrad',
  'marketing.set_tags': 'Taggar ändrade',
  'marketing.delete_contact': 'Kontakt borttagen',
  'marketing.import': 'Kontakter importerade',
  'marketing.segment_create': 'Segment skapat',
  'marketing.segment_update': 'Segment ändrat',
  'marketing.segment_delete': 'Segment borttaget',
  'marketing.campaign_create': 'Kampanj skapad',
  'marketing.campaign_test': 'Kampanj testutskick',
  'marketing.campaign_send': 'Kampanj skickad',
  'marketing.campaign_schedule': 'Kampanj schemalagd',
  'marketing.campaign_delete': 'Kampanj borttagen',
  'marketing.occasion_toggle': 'Tillfälle på/av',
  'marketing.occasion_update': 'Tillfälle ändrat',
  'marketing.occasion_create': 'Tillfälle tillagt',
  'marketing.occasion_delete': 'Tillfälle borttaget',
  'integration.replay': 'Webhook ombearbetad',
  'user.create': 'Användare skapad',
  'user.set_role': 'Roll ändrad',
  'user.set_active': 'Användare aktiverad/inaktiverad',
  'user.delete': 'Användare borttagen',
};

export const ENTITY_LABEL: Record<string, string> = {
  orders: 'Order', quotes: 'Offert', customers: 'Kund', crm_interactions: 'CRM',
  email_templates: 'E-postmall', media: 'Media', shipping_rules: 'Frakt', discount_codes: 'Rabatt',
  price_settings: 'Pris', thickness_prices: 'Pris', extras: 'Tillägg', settings: 'Inställning', admin_users: 'Användare',
  marketing_contacts: 'Prenumerant', segments: 'Segment', campaigns: 'Kampanj', occasions: 'Tillfälle',
  webhook_events: 'Webhook',
};

/** Filter tabs → the entities they cover (DB-filterable via .in). */
export const AUDIT_TABS: { value: string; label: string; entities?: string[] }[] = [
  { value: 'all', label: 'Alla' },
  { value: 'pricing', label: 'Priser', entities: ['price_settings', 'thickness_prices', 'extras'] },
  { value: 'orders', label: 'Ordrar & offerter', entities: ['orders', 'quotes'] },
  { value: 'customers', label: 'Kunder & CRM', entities: ['customers', 'crm_interactions'] },
  { value: 'commerce', label: 'Frakt & rabatter', entities: ['shipping_rules', 'discount_codes'] },
  { value: 'content', label: 'E-post & media', entities: ['email_templates', 'media'] },
  { value: 'marketing', label: 'Kampanjer', entities: ['marketing_contacts', 'segments', 'campaigns', 'occasions'] },
  { value: 'settings', label: 'Inställningar', entities: ['settings'] },
  { value: 'users', label: 'Användare', entities: ['admin_users'] },
];

export interface AuditRow {
  id: string;
  actorEmail: string;
  actorKind: string;
  action: string;
  actionLabel: string;
  entity: string;
  entityLabel: string;
  entityId: string;
  data: Record<string, unknown> | null;
  createdAt: string;
}

export interface AuditPage {
  rows: AuditRow[];
  total: number;
  page: number;
  pageSize: number;
}

const PAGE_SIZE = 50;

export async function listAuditLog(opts: { tab?: string; q?: string; page?: number } = {}): Promise<AuditPage> {
  const page = Math.max(1, opts.page ?? 1);
  if (!supabaseAdmin) return { rows: [], total: 0, page, pageSize: PAGE_SIZE };

  let query = supabaseAdmin.from('audit_log').select('id, actor, action, entity, entity_id, data, created_at', { count: 'exact' });

  const tab = AUDIT_TABS.find((t) => t.value === opts.tab);
  if (tab?.entities) query = query.in('entity', tab.entities);
  const q = opts.q?.trim();
  if (q) query = query.or(`action.ilike.%${q}%,entity_id.ilike.%${q}%`);

  const from = (page - 1) * PAGE_SIZE;
  const { data, count } = await query.order('created_at', { ascending: false }).range(from, from + PAGE_SIZE - 1);

  const rows: AuditRow[] = ((data ?? []) as { id: string; actor: { kind?: string; email?: string }; action: string; entity: string; entity_id: string; data: Record<string, unknown> | null; created_at: string }[]).map((r) => ({
    id: r.id,
    actorEmail: r.actor?.email ?? '',
    actorKind: r.actor?.kind ?? 'system',
    action: r.action,
    actionLabel: ACTION_LABEL[r.action] ?? r.action,
    entity: r.entity,
    entityLabel: ENTITY_LABEL[r.entity] ?? r.entity,
    entityId: r.entity_id,
    data: r.data,
    createdAt: r.created_at,
  }));

  return { rows, total: count ?? 0, page, pageSize: PAGE_SIZE };
}
