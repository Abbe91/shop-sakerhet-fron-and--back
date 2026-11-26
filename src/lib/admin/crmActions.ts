'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser } from './auth';
import { logAudit } from './audit';
import { sendLoggedEmail } from '@/lib/integrations/email/log.server';

type Result = { ok: true; message?: string } | { ok: false; error: string };

async function auth() {
  const admin = await getAdminUser();
  // Support may log interactions and e-mail customers; production role may not.
  return admin && supabaseAdmin && admin.role !== 'production' ? admin : null;
}

async function emailFor(customerId: string): Promise<{ email: string; name: string } | null> {
  const { data } = await supabaseAdmin!.from('customers').select('email, full_name').eq('id', customerId).maybeSingle();
  const c = data as { email: string; full_name: string } | null;
  return c ? { email: c.email, name: c.full_name } : null;
}

const logSchema = z.object({
  customerId: z.string().uuid(),
  type: z.enum(['note', 'call', 'email', 'meeting', 'follow_up']),
  body: z.string().trim().min(1, 'Skriv något').max(4000),
  followUpAt: z.string().optional().nullable(),
});

/** Log a CRM interaction (note/call/meeting/follow-up) against a customer. */
export async function logInteraction(input: unknown): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const parsed = logSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltig inmatning.' };
  const d = parsed.data;

  const c = await emailFor(d.customerId);
  if (!c) return { ok: false, error: 'Kunden hittades inte.' };

  await supabaseAdmin!.from('crm_interactions').insert({
    customer_id: d.customerId, email: c.email, type: d.type, body: d.body,
    follow_up_at: d.followUpAt || null, created_by: admin.id,
  });
  await logAudit(admin, 'crm.log_interaction', 'crm_interactions', d.customerId, { type: d.type });
  revalidatePath(`/admin/customers/${d.customerId}`);
  return { ok: true, message: 'Aktivitet loggad.' };
}

export async function deleteInteraction(id: string, customerId: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  await supabaseAdmin!.from('crm_interactions').delete().eq('id', id);
  await logAudit(admin, 'crm.delete_interaction', 'crm_interactions', id);
  revalidatePath(`/admin/customers/${customerId}`);
  return { ok: true, message: 'Borttagen.' };
}

const emailSchema = z.object({
  customerId: z.string().uuid(),
  subject: z.string().trim().min(1, 'Ange ett ämne').max(200),
  body: z.string().trim().min(1, 'Skriv ett meddelande').max(5000),
});

/** Send a free-text e-mail to the customer. Logged to email_messages AND the CRM timeline. */
export async function sendCustomerEmail(input: unknown): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const parsed = emailSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltig inmatning.' };
  const d = parsed.data;

  const c = await emailFor(d.customerId);
  if (!c) return { ok: false, error: 'Kunden hittades inte.' };

  const res = await sendLoggedEmail({ to: c.email, subject: d.subject, text: d.body, customerId: d.customerId });
  // Mirror into the timeline as an interaction so it reads naturally alongside notes.
  await supabaseAdmin!.from('crm_interactions').insert({
    customer_id: d.customerId, email: c.email, type: 'email', body: `${d.subject}\n\n${d.body}`, created_by: admin.id,
  });
  await logAudit(admin, 'crm.send_email', 'customers', d.customerId, { subject: d.subject });
  revalidatePath(`/admin/customers/${d.customerId}`);
  return res.ok ? { ok: true, message: `E-post skickad till ${c.email}.` } : { ok: false, error: 'E-posttjänsten returnerade ett fel (se E-post-loggen).' };
}
