import type { EmailProvider } from './types';

/**
 * Resend adapter. Active when RESEND_API_KEY is set (owner's chosen provider).
 * Minimal implementation via the Resend REST API — expand in Phase 7.
 */
export function createResendProvider(apiKey: string, from: string): EmailProvider {
  return {
    id: 'resend',
    async send(msg) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from,
            to: msg.to,
            subject: msg.subject,
            text: msg.text,
            html: msg.html,
            ...(msg.headers ? { headers: msg.headers } : {}),
          }),
        });
        if (!res.ok) return { ok: false, error: `Resend ${res.status}` };
        const body = (await res.json().catch(() => ({}))) as { id?: string };
        return { ok: true, id: body.id };
      } catch (e) {
        return { ok: false, error: String(e) };
      }
    },
  };
}
