'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser, canManage } from './auth';
import { logAudit } from './audit';

type Result = { ok: true; message?: string } | { ok: false; error: string };

async function auth() {
  const admin = await getAdminUser();
  return admin && supabaseAdmin && canManage(admin.role) ? admin : null;
}

async function logConsent(email: string, type: string, actorId: string) {
  await supabaseAdmin!.from('marketing_consent_events').insert({ email, type, source: 'admin', actor: { kind: 'admin', id: actorId } });
}

/** Toggle soft opt-in (off by default; explained in the UI as offered-opt-out basis). */
export async function setSoftOptin(id: string, on: boolean): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const { data } = await supabaseAdmin!.from('marketing_contacts').select('email, consent_status, suppressed').eq('id', id).maybeSingle();
  const c = data as { email: string; consent_status: string; suppressed: boolean } | null;
  if (!c) return { ok: false, error: 'Kontakten hittades inte.' };
  if (on && c.suppressed) return { ok: false, error: 'Spärrad kontakt kan inte få mjuk opt-in.' };
  await supabaseAdmin!.from('marketing_contacts').update({ soft_optin: on }).eq('id', id);
  if (on) await logConsent(c.email, 'soft_optin', admin.id);
  await logAudit(admin, 'marketing.soft_optin', 'marketing_contacts', id, { changes: [{ label: 'Mjuk opt-in', before: !on, after: on, unit: 'bool' }] });
  revalidatePath('/admin/kampanjer/prenumeranter');
  return { ok: true, message: 'Sparat.' };
}

export async function adminUnsubscribe(id: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const { data } = await supabaseAdmin!.from('marketing_contacts').select('email, consent_status').eq('id', id).maybeSingle();
  const c = data as { email: string; consent_status: string } | null;
  if (!c) return { ok: false, error: 'Kontakten hittades inte.' };
  await supabaseAdmin!.from('marketing_contacts').update({ consent_status: 'unsubscribed', unsubscribed_at: new Date().toISOString() }).eq('id', id);
  await logConsent(c.email, 'unsubscribe', admin.id);
  await logAudit(admin, 'marketing.unsubscribe', 'marketing_contacts', id, { changes: [{ label: 'Status', before: c.consent_status, after: 'unsubscribed' }] });
  revalidatePath('/admin/kampanjer/prenumeranter');
  return { ok: true, message: 'Avregistrerad.' };
}

export async function suppressContact(id: string, reason = 'manuell'): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const { data } = await supabaseAdmin!.from('marketing_contacts').select('email').eq('id', id).maybeSingle();
  const c = data as { email: string } | null;
  if (!c) return { ok: false, error: 'Kontakten hittades inte.' };
  await supabaseAdmin!.from('marketing_contacts').update({ suppressed: true, suppression_reason: reason }).eq('id', id);
  await logConsent(c.email, 'suppress', admin.id);
  await logAudit(admin, 'marketing.suppress', 'marketing_contacts', id, { reason });
  revalidatePath('/admin/kampanjer/prenumeranter');
  return { ok: true, message: 'Spärrad.' };
}

export async function setContactTags(id: string, tagsCsv: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const tags = tagsCsv.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 20);
  await supabaseAdmin!.from('marketing_contacts').update({ tags }).eq('id', id);
  await logAudit(admin, 'marketing.set_tags', 'marketing_contacts', id, { tags });
  revalidatePath('/admin/kampanjer/prenumeranter');
  return { ok: true, message: 'Taggar sparade.' };
}

export async function deleteContact(id: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  await supabaseAdmin!.from('marketing_contacts').delete().eq('id', id);
  await logAudit(admin, 'marketing.delete_contact', 'marketing_contacts', id);
  revalidatePath('/admin/kampanjer/prenumeranter');
  return { ok: true, message: 'Borttagen.' };
}
