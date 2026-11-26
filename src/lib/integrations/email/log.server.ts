import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { getEmailProvider } from './index';

export interface LoggedEmailOpts {
  to: string;
  subject: string;
  text: string;
  html?: string;
  templateKey?: string;
  customerId?: string | null;
  orderId?: string | null;
}

/**
 * Send an e-mail via the configured provider AND record it in `email_messages`
 * (status sent/failed) so it appears in the E-post log and the customer timeline.
 * Best-effort: never throws — e-mail/logging failures must not break a flow.
 */
export async function sendLoggedEmail(opts: LoggedEmailOpts): Promise<{ ok: boolean }> {
  const provider = getEmailProvider();
  let ok = true;
  let error = '';
  try {
    const r = await provider.send({ to: opts.to, subject: opts.subject, text: opts.text, html: opts.html });
    ok = r.ok;
    if (!r.ok) error = r.error ?? 'okänt fel';
  } catch (e) {
    ok = false;
    error = e instanceof Error ? e.message : String(e);
  }

  if (supabaseAdmin) {
    try {
      await supabaseAdmin.from('email_messages').insert({
        to_email: opts.to,
        subject: opts.subject,
        body: opts.text,
        template_key: opts.templateKey ?? '',
        customer_id: opts.customerId ?? null,
        order_id: opts.orderId ?? null,
        provider: provider.id,
        status: ok ? 'sent' : 'failed',
        error,
      });
    } catch {
      /* logging must not break the sending flow */
    }
  }
  return { ok };
}
