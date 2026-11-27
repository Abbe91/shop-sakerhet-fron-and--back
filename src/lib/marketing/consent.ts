import 'server-only';

import { randomBytes } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { MARKETING_CONSENT_VERSION } from './consentText';

export type ConsentSource = 'checkout' | 'account' | 'consultation' | 'footer' | 'manual' | 'import';
type EventType = 'subscribe' | 'confirm' | 'unsubscribe' | 'soft_optin' | 'import' | 'resubscribe' | 'suppress';

export interface MarketingContact {
  id: string;
  email: string;
  name: string;
  consent_status: 'none' | 'pending' | 'subscribed' | 'unsubscribed';
  suppressed: boolean;
  unsubscribe_token: string;
  customer_id: string | null;
  city: string;
  postcode: string;
}

const token = () => randomBytes(16).toString('hex');

async function logEvent(email: string, type: EventType, source: string, ip = '', textVersion = '', actor?: Record<string, unknown>) {
  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin.from('marketing_consent_events').insert({ email, type, source, ip, text_version: textVersion, actor: actor ?? { kind: 'system' } });
  } catch { /* proof-logging must not break the flow */ }
}

async function getContact(email: string): Promise<MarketingContact | null> {
  if (!supabaseAdmin) return null;
  const { data } = await supabaseAdmin.from('marketing_contacts').select('id, email, name, consent_status, suppressed, unsubscribe_token, customer_id, city, postcode').ilike('email', email).maybeSingle();
  return (data as MarketingContact | null) ?? null;
}

/**
 * Record an EXPLICIT marketing consent (ticked checkbox at checkout/account/consultation).
 * Upserts the contact to 'subscribed' and appends a proof event. Suppressed contacts are left
 * untouched. Best-effort (never throws) so it can run inside order/consultation flows.
 */
export async function recordConsent(opts: {
  email: string; name?: string; source: ConsentSource; ip?: string; customerId?: string | null; city?: string; postcode?: string;
}): Promise<void> {
  if (!supabaseAdmin) return;
  const email = opts.email.trim();
  if (!email) return;
  try {
    const existing = await getContact(email);
    if (existing?.suppressed) return; // suppression wins over new consent
    const now = new Date().toISOString();
    const row = {
      email,
      name: opts.name ?? existing?.name ?? '',
      customer_id: opts.customerId ?? existing?.customer_id ?? null,
      consent_status: 'subscribed' as const,
      consent_source: opts.source,
      consent_at: now,
      consent_ip: opts.ip ?? '',
      consent_text_version: MARKETING_CONSENT_VERSION,
      confirmed_at: now,
      unsubscribed_at: null,
      city: opts.city ?? existing?.city ?? '',
      postcode: opts.postcode ?? existing?.postcode ?? '',
    };
    if (existing) await supabaseAdmin.from('marketing_contacts').update(row).eq('id', existing.id);
    else await supabaseAdmin.from('marketing_contacts').insert(row);
    await logEvent(email, existing?.consent_status === 'unsubscribed' ? 'resubscribe' : 'subscribe', opts.source, opts.ip, MARKETING_CONSENT_VERSION);
  } catch { /* best-effort */ }
}

/** Begin a double-opt-in newsletter signup: create/refresh a 'pending' contact + return the
 *  confirm token. Returns { already: true } if already subscribed, null if suppressed/blocked. */
export async function startDoubleOptIn(email: string, name = '', ip = ''): Promise<{ token: string } | { already: true } | null> {
  if (!supabaseAdmin) return null;
  const e = email.trim();
  if (!e) return null;
  const existing = await getContact(e);
  if (existing?.suppressed) return null;
  if (existing?.consent_status === 'subscribed') return { already: true };
  const t = token();
  const row = { email: e, name, consent_status: 'pending' as const, consent_source: 'footer' as const, consent_ip: ip, consent_text_version: MARKETING_CONSENT_VERSION, double_optin_token: t };
  if (existing) await supabaseAdmin.from('marketing_contacts').update(row).eq('id', existing.id);
  else await supabaseAdmin.from('marketing_contacts').insert(row);
  return { token: t };
}

/** Confirm a double-opt-in from the e-mailed link. */
export async function confirmDoubleOptIn(tok: string): Promise<{ ok: boolean; email?: string }> {
  if (!supabaseAdmin || !tok) return { ok: false };
  const { data } = await supabaseAdmin.from('marketing_contacts').select('id, email, consent_status, suppressed').eq('double_optin_token', tok).maybeSingle();
  const c = data as { id: string; email: string; consent_status: string; suppressed: boolean } | null;
  if (!c || c.suppressed) return { ok: false };
  const now = new Date().toISOString();
  await supabaseAdmin.from('marketing_contacts').update({ consent_status: 'subscribed', confirmed_at: now, consent_at: now, double_optin_token: null }).eq('id', c.id);
  await logEvent(c.email, 'confirm', 'footer', '', MARKETING_CONSENT_VERSION);
  return { ok: true, email: c.email };
}

/** One-click unsubscribe via the per-contact token. Immediate and permanent. */
export async function unsubscribeByToken(tok: string): Promise<{ ok: boolean; email?: string }> {
  if (!supabaseAdmin || !tok) return { ok: false };
  const { data } = await supabaseAdmin.from('marketing_contacts').select('id, email').eq('unsubscribe_token', tok).maybeSingle();
  const c = data as { id: string; email: string } | null;
  if (!c) return { ok: false };
  await supabaseAdmin.from('marketing_contacts').update({ consent_status: 'unsubscribed', unsubscribed_at: new Date().toISOString() }).eq('id', c.id);
  await logEvent(c.email, 'unsubscribe', 'self', '', MARKETING_CONSENT_VERSION);
  return { ok: true, email: c.email };
}

/**
 * Import a contact from a CSV (admin confirmed lawful consent). Marks 'subscribed' with source
 * 'import' — but NEVER overrides an existing unsubscribe or suppression (those are not a fresh
 * explicit action by the person). Returns the outcome for an import summary.
 */
export async function importContact(opts: { email: string; name?: string; city?: string; postcode?: string; tags?: string[]; source: ConsentSource; actor?: Record<string, unknown> }): Promise<'imported' | 'updated' | 'skipped'> {
  if (!supabaseAdmin) return 'skipped';
  const email = opts.email.trim();
  if (!email) return 'skipped';
  const existing = await getContact(email);
  if (existing && (existing.suppressed || existing.consent_status === 'unsubscribed')) return 'skipped';
  const now = new Date().toISOString();
  const row = {
    email, name: opts.name ?? existing?.name ?? '', consent_status: 'subscribed' as const, consent_source: opts.source,
    consent_at: now, confirmed_at: now, consent_text_version: MARKETING_CONSENT_VERSION,
    city: opts.city ?? existing?.city ?? '', postcode: opts.postcode ?? existing?.postcode ?? '',
    ...(opts.tags && opts.tags.length ? { tags: opts.tags } : {}),
  };
  if (existing) { await supabaseAdmin.from('marketing_contacts').update(row).eq('id', existing.id); }
  else { await supabaseAdmin.from('marketing_contacts').insert(row); }
  await logEvent(email, 'import', opts.source, '', MARKETING_CONSENT_VERSION, opts.actor);
  return existing ? 'updated' : 'imported';
}

/** Current consent status for an e-mail (for the account page toggle). */
export async function getConsentStatus(email: string): Promise<'none' | 'pending' | 'subscribed' | 'unsubscribed'> {
  const c = await getContact(email);
  return c?.consent_status ?? 'none';
}

/** Unsubscribe by e-mail (logged-in account toggle). Immediate. */
export async function unsubscribeByEmail(email: string, actor?: Record<string, unknown>): Promise<void> {
  if (!supabaseAdmin) return;
  const c = await getContact(email);
  if (!c) return;
  await supabaseAdmin.from('marketing_contacts').update({ consent_status: 'unsubscribed', unsubscribed_at: new Date().toISOString() }).eq('id', c.id);
  await logEvent(c.email, 'unsubscribe', 'account', '', MARKETING_CONSENT_VERSION, actor);
}

/** Re-subscribe via the unsubscribe-confirmation page ("subscribe again"). Explicit action. */
export async function resubscribeByToken(tok: string): Promise<{ ok: boolean }> {
  if (!supabaseAdmin || !tok) return { ok: false };
  const { data } = await supabaseAdmin.from('marketing_contacts').select('id, email, suppressed').eq('unsubscribe_token', tok).maybeSingle();
  const c = data as { id: string; email: string; suppressed: boolean } | null;
  if (!c || c.suppressed) return { ok: false };
  const now = new Date().toISOString();
  await supabaseAdmin.from('marketing_contacts').update({ consent_status: 'subscribed', consent_at: now, confirmed_at: now, unsubscribed_at: null }).eq('id', c.id);
  await logEvent(c.email, 'resubscribe', 'self', '', MARKETING_CONSENT_VERSION);
  return { ok: true };
}
