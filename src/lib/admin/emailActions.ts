'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser, canManage } from './auth';
import { logAudit } from './audit';
import { TEMPLATE_META } from './email';
import { interpolate } from '@/lib/integrations/email';
import { sendLoggedEmail } from '@/lib/integrations/email/log.server';

type Result = { ok: true; message?: string } | { ok: false; error: string };

async function auth() {
  const admin = await getAdminUser();
  return admin && supabaseAdmin && canManage(admin.role) ? admin : null;
}

const tplSchema = z.object({
  key: z.string().refine((k) => k in TEMPLATE_META, 'Okänd mall.'),
  subject: z.string().trim().max(200),
  body: z.string().max(5000),
});

/** Create/update a transactional template (owner/admin). */
export async function saveTemplate(input: unknown): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const parsed = tplSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Ogiltig mall.' };
  const { key, subject, body } = parsed.data;

  await supabaseAdmin!.from('email_templates').upsert({ key, subject, body, updated_by: admin.id }, { onConflict: 'key' });
  await logAudit(admin, 'email.template_save', 'email_templates', key, { subject });
  revalidatePath('/admin/email');
  return { ok: true, message: 'Mall sparad.' };
}

/** Send a test of a template to an address, rendered with sample data. Logged. */
export async function sendTestEmail(key: string, to: string): Promise<Result> {
  const admin = await auth();
  if (!admin) return { ok: false, error: 'Behörighet saknas.' };
  const meta = TEMPLATE_META[key];
  if (!meta) return { ok: false, error: 'Okänd mall.' };
  if (!z.string().email().safeParse(to.trim()).success) return { ok: false, error: 'Ogiltig e-postadress.' };

  const { data } = await supabaseAdmin!.from('email_templates').select('subject, body').eq('key', key).maybeSingle();
  const t = data as { subject: string; body: string } | null;
  if (!t || (!t.subject && !t.body)) return { ok: false, error: 'Spara mallen innan du skickar ett test.' };

  const subject = `[TEST] ${interpolate(t.subject, meta.sample)}`;
  const body = interpolate(t.body, meta.sample);
  const res = await sendLoggedEmail({ to: to.trim(), subject, text: body, templateKey: key });
  await logAudit(admin, 'email.test_send', 'email_templates', key, { to });
  revalidatePath('/admin/email');

  const devMode = !process.env.RESEND_API_KEY;
  if (!res.ok) return { ok: false, error: 'E-posttjänsten returnerade ett fel (se loggen).' };
  return { ok: true, message: devMode ? 'Testutskick loggat (dev-läge – ingen e-post skickades).' : `Testutskick skickat till ${to}.` };
}
