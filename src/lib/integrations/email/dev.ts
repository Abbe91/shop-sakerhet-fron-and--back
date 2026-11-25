import type { EmailProvider } from './types';

/** Dev adapter — logs the email instead of sending. Used when RESEND_API_KEY is unset. */
export const devEmailProvider: EmailProvider = {
  id: 'dev',
  async send(msg) {
    // eslint-disable-next-line no-console
    console.info(`[email:dev] → ${msg.to} · ${msg.subject}\n${msg.text}`);
    return { ok: true };
  },
};
