export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailProvider {
  readonly id: string;
  send(msg: EmailMessage): Promise<{ ok: boolean; error?: string }>;
}
