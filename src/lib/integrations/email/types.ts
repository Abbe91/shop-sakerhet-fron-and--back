export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Extra headers, e.g. List-Unsubscribe for campaigns. */
  headers?: Record<string, string>;
}

export interface EmailProvider {
  readonly id: string;
  /** `id` is the provider's message id (e.g. Resend email_id), when available. */
  send(msg: EmailMessage): Promise<{ ok: boolean; id?: string; error?: string }>;
}
