import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { devEmailProvider } from './dev';
import { createResendProvider } from './resend';
import type { EmailProvider } from './types';

export type { EmailMessage, EmailProvider } from './types';

/** Email provider registry: Resend when configured, else the dev logger. */
export function getEmailProvider(): EmailProvider {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? 'Säkerhetab <info@sakerhetab.se>';
  return key ? createResendProvider(key, from) : devEmailProvider;
}

/** Interpolate {{token}} placeholders in a template string. */
export function interpolate(template: string, data: Record<string, string | number>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, k) => String(data[k] ?? ''));
}

/**
 * Render a Swedish transactional template from the `email_templates` table (admin-editable).
 * Returns null if the template is missing so callers can fall back.
 */
export async function renderTemplate(
  key: string,
  data: Record<string, string | number>,
): Promise<{ subject: string; text: string } | null> {
  if (!supabaseAdmin) return null;
  const { data: row } = await supabaseAdmin
    .from('email_templates')
    .select('subject, body')
    .eq('key', key)
    .maybeSingle();
  const t = row as { subject: string; body: string } | null;
  if (!t) return null;
  return { subject: interpolate(t.subject, data), text: interpolate(t.body, data) };
}
