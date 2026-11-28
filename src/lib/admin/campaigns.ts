import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import type { Block } from '@/lib/marketing/blocks';

export interface CampaignSummary {
  id: string; name: string; subject: string; status: string; sentCount: number; scheduledAt: string | null; sentAt: string | null; createdAt: string;
}

export async function listCampaigns(): Promise<CampaignSummary[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin.from('campaigns')
    .select('id, name, subject, status, sent_count, scheduled_at, sent_at, created_at')
    .order('created_at', { ascending: false }).limit(200);
  return ((data ?? []) as { id: string; name: string; subject: string; status: string; sent_count: number; scheduled_at: string | null; sent_at: string | null; created_at: string }[]).map((c) => ({
    id: c.id, name: c.name, subject: c.subject, status: c.status, sentCount: c.sent_count, scheduledAt: c.scheduled_at, sentAt: c.sent_at, createdAt: c.created_at,
  }));
}

export interface CampaignDetail {
  id: string; name: string; subject: string; previewText: string; fromEmail: string; fromName: string;
  allConsented: boolean; segmentIds: string[]; templateKey: string; blocks: Block[]; discountCodeId: string | null;
  status: string; scheduledAt: string | null;
}

export async function getCampaign(id: string): Promise<CampaignDetail | null> {
  if (!supabaseAdmin) return null;
  const { data } = await supabaseAdmin.from('campaigns')
    .select('id, name, subject, preview_text, from_email, from_name, all_consented, segment_ids, template_key, blocks, discount_code_id, status, scheduled_at')
    .eq('id', id).maybeSingle();
  if (!data) return null;
  const c = data as Record<string, unknown>;
  return {
    id: c.id as string, name: c.name as string, subject: c.subject as string, previewText: c.preview_text as string,
    fromEmail: c.from_email as string, fromName: c.from_name as string, allConsented: c.all_consented as boolean,
    segmentIds: (c.segment_ids as string[]) ?? [], templateKey: c.template_key as string, blocks: (c.blocks as Block[]) ?? [],
    discountCodeId: (c.discount_code_id as string | null) ?? null, status: c.status as string, scheduledAt: (c.scheduled_at as string | null) ?? null,
  };
}

/** Active discount codes for the attach dropdown. */
export async function listActiveDiscounts(): Promise<{ id: string; code: string }[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin.from('discount_codes').select('id, code').eq('is_active', true).order('code');
  return ((data ?? []) as { id: string; code: string }[]);
}

export interface RecipientStats { queued: number; sent: number; failed: number; delivered: number; opened: number; clicked: number; bounced: number; unsubscribed: number; total: number }

export async function getRecipientStats(id: string): Promise<RecipientStats> {
  const empty = { queued: 0, sent: 0, failed: 0, delivered: 0, opened: 0, clicked: 0, bounced: 0, unsubscribed: 0, total: 0 };
  if (!supabaseAdmin) return empty;
  const { data } = await supabaseAdmin.from('campaign_recipients').select('status').eq('campaign_id', id);
  const rows = (data ?? []) as { status: string }[];
  const s = { ...empty, total: rows.length };
  for (const r of rows) if (r.status in s) (s as Record<string, number>)[r.status] += 1;
  return s;
}
