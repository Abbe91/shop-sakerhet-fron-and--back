import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { campaignSlug } from '@/lib/marketing/slug';
import type { Block } from '@/lib/marketing/blocks';

const PAID = new Set(['paid', 'in_production', 'ready_to_ship', 'shipped', 'delivered', 'completed', 'invoiced']);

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

/** Orders/revenue attributed to a campaign via UTM slug or its discount code, within 30 days of send. */
export async function getCampaignAttribution(id: string): Promise<{ orders: number; revenueOre: number }> {
  const zero = { orders: 0, revenueOre: 0 };
  if (!supabaseAdmin) return zero;
  const { data: c } = await supabaseAdmin.from('campaigns').select('name, discount_code_id, sent_at').eq('id', id).maybeSingle();
  const camp = c as { name: string; discount_code_id: string | null; sent_at: string | null } | null;
  if (!camp) return zero;

  const slug = campaignSlug(camp.name);
  let code = '';
  if (camp.discount_code_id) {
    const { data: d } = await supabaseAdmin.from('discount_codes').select('code').eq('id', camp.discount_code_id).maybeSingle();
    code = (d as { code: string } | null)?.code ?? '';
  }
  const filters: string[] = [];
  if (slug) filters.push(`utm_campaign.eq.${slug}`);
  if (code) filters.push(`discount_code.ilike.${code}`);
  if (filters.length === 0) return zero;

  const { data: orders } = await supabaseAdmin.from('orders').select('total_ore, status, placed_at, created_at').or(filters.join(',')).limit(2000);
  const start = camp.sent_at ? new Date(camp.sent_at).getTime() : 0;
  const end = camp.sent_at ? start + 30 * 86_400_000 : Infinity;
  let count = 0, revenueOre = 0;
  for (const o of (orders ?? []) as { total_ore: number; status: string; placed_at: string | null; created_at: string }[]) {
    const t = new Date(o.placed_at ?? o.created_at).getTime();
    if (camp.sent_at && (t < start || t > end)) continue;
    if (!PAID.has(o.status)) continue;
    count += 1; revenueOre += o.total_ore;
  }
  return { orders: count, revenueOre };
}
