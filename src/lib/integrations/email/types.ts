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
  send(msg: EmailMessage): Promise<{ ok: boolean; error?: string }>;
}
