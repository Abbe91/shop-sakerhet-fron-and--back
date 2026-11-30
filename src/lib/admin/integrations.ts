import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

export interface WebhookEventRow {
  id: string;
  provider: string;
  eventType: string;
  status: string;
  signatureVerified: boolean;
  error: string;
  createdAt: string;
  processedAt: string | null;
}

export interface WebhookPage { rows: WebhookEventRow[]; total: number; page: number; pageSize: number }

const PAGE_SIZE = 50;

export async function listWebhookEvents(opts: { provider?: string; status?: string; q?: string; page?: number } = {}): Promise<WebhookPage> {
  const page = Math.max(1, opts.page ?? 1);
  if (!supabaseAdmin) return { rows: [], total: 0, page, pageSize: PAGE_SIZE };

  let query = supabaseAdmin.from('webhook_events').select('id, provider, event_type, status, signature_verified, error, created_at, processed_at', { count: 'exact' });
  if (opts.provider && opts.provider !== 'all') query = query.eq('provider', opts.provider);
  if (opts.status && opts.status !== 'all') query = query.eq('status', opts.status);
  if (opts.q) query = query.or(`event_type.ilike.%${opts.q}%,idempotency_key.ilike.%${opts.q}%`);

  const from = (page - 1) * PAGE_SIZE;
  const { data, count } = await query.order('created_at', { ascending: false }).range(from, from + PAGE_SIZE - 1);
  const rows = ((data ?? []) as { id: string; provider: string; event_type: string; status: string; signature_verified: boolean; error: string; created_at: string; processed_at: string | null }[]).map((r) => ({
    id: r.id, provider: r.provider, eventType: r.event_type, status: r.status, signatureVerified: r.signature_verified, error: r.error, createdAt: r.created_at, processedAt: r.processed_at,
  }));
  return { rows, total: count ?? 0, page, pageSize: PAGE_SIZE };
}

export async function getWebhookEvent(id: string): Promise<(WebhookEventRow & { idempotencyKey: string; payload: unknown }) | null> {
  if (!supabaseAdmin) return null;
  const { data } = await supabaseAdmin.from('webhook_events').select('id, provider, event_type, status, signature_verified, error, created_at, processed_at, idempotency_key, payload').eq('id', id).maybeSingle();
  if (!data) return null;
  const r = data as Record<string, unknown>;
  return {
    id: r.id as string, provider: r.provider as string, eventType: r.event_type as string, status: r.status as string,
    signatureVerified: r.signature_verified as boolean, error: r.error as string, createdAt: r.created_at as string,
    processedAt: (r.processed_at as string | null) ?? null, idempotencyKey: (r.idempotency_key as string) ?? '', payload: r.payload,
  };
}

export interface IntegrationStatus {
  stripe: { configured: boolean; webhook: boolean; testMode: boolean };
  resend: { configured: boolean; webhook: boolean };
  cron: { configured: boolean };
  counts: { total: number; received: number; processed: number; failed: number; ignored: number };
}

export async function getIntegrationStatus(): Promise<IntegrationStatus> {
  const counts = { total: 0, received: 0, processed: 0, failed: 0, ignored: 0 };
  if (supabaseAdmin) {
    const { data } = await supabaseAdmin.from('webhook_events').select('status').limit(5000);
    const rows = (data ?? []) as { status: string }[];
    counts.total = rows.length;
    for (const r of rows) if (r.status in counts) (counts as Record<string, number>)[r.status] += 1;
  }
  const stripeKey = process.env.STRIPE_SECRET_KEY ?? '';
  return {
    stripe: { configured: !!stripeKey, webhook: !!process.env.STRIPE_WEBHOOK_SECRET, testMode: stripeKey.startsWith('sk_test') },
    resend: { configured: !!process.env.RESEND_API_KEY, webhook: !!process.env.RESEND_WEBHOOK_SECRET },
    cron: { configured: !!process.env.CRON_SECRET },
    counts,
  };
}
