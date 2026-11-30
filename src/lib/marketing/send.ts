import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { getEmailProvider } from '@/lib/integrations/email';
import { getSiteUrl } from '@/lib/siteUrl';
import { loadCoefficients } from '@/lib/pricing/loadCoefficients.server';
import { computePrice } from '@/lib/pricing/calculate';
import { listSubscribers, toProjection } from '@/lib/admin/subscribers';
import { matchesSegment, isCampaignEligible, type SegmentCriteria } from './segment';
import { renderCampaignHtml, renderCampaignText } from './render';
import { campaignSlug } from './slug';
import type { Block, RenderContext } from './blocks';

export interface CampaignRow {
  id: string; name: string; subject: string; preview_text: string; from_email: string; from_name: string;
  all_consented: boolean; segment_ids: string[]; blocks: Block[]; discount_code_id: string | null; status: string;
}

export async function loadCampaign(id: string): Promise<CampaignRow | null> {
  if (!supabaseAdmin) return null;
  const { data } = await supabaseAdmin.from('campaigns')
    .select('id, name, subject, preview_text, from_email, from_name, all_consented, segment_ids, blocks, discount_code_id, status')
    .eq('id', id).maybeSingle();
  return (data as CampaignRow | null) ?? null;
}

/** Eligible recipients (subscribed, not suppressed) matching the campaign's segments (or all). */
export async function resolveRecipients(c: Pick<CampaignRow, 'all_consented' | 'segment_ids'>): Promise<{ email: string; name: string; token: string }[]> {
  if (!supabaseAdmin) return [];
  const rows = await listSubscribers();
  let criteria: SegmentCriteria[] = [];
  if (!c.all_consented && c.segment_ids?.length) {
    const { data } = await supabaseAdmin.from('segments').select('criteria').in('id', c.segment_ids);
    criteria = ((data ?? []) as { criteria: SegmentCriteria }[]).map((s) => s.criteria ?? {});
  }
  return rows
    .filter((r) => isCampaignEligible(toProjection(r)) && (c.all_consented || criteria.some((cr) => matchesSegment(toProjection(r), cr))))
    .map((r) => ({ email: r.email, name: r.name, token: r.unsubscribeToken }));
}

export async function countRecipients(c: Pick<CampaignRow, 'all_consented' | 'segment_ids'>): Promise<number> {
  return (await resolveRecipients(c)).length;
}

/** Mark a campaign recipient as unsubscribed (attribution from the per-campaign unsubscribe link). */
export async function markCampaignUnsubscribed(campaignId: string, email: string): Promise<void> {
  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin.from('campaign_recipients').update({ status: 'unsubscribed' }).eq('campaign_id', campaignId).ilike('email', email);
  } catch { /* best-effort */ }
}

async function baseContext(c: CampaignRow): Promise<Omit<RenderContext, 'unsubscribeUrl'>> {
  const site = getSiteUrl();
  let brand = 'Säkerhetab', companyLine = 'Säkerhetab';
  if (supabaseAdmin) {
    const { data } = await supabaseAdmin.from('settings').select('value').eq('key', 'company').maybeSingle();
    const v = (data as { value: { brandName?: string; email?: string; phone?: string } } | null)?.value ?? {};
    brand = v.brandName ?? brand;
    companyLine = [v.brandName ?? 'Säkerhetab', v.email, v.phone].filter(Boolean).join(' · ');
  }

  // "Från"-price baseline (small, thinnest). Pricing is geometry-based, same across models.
  const coeffs = await loadCoefficients();
  const p = computePrice({ widthMm: 400, heightMm: 400, thicknessMm: 4, quantity: 1, addOns: [] }, coeffs);
  const modelFromPrices: Record<string, number> = {};
  for (const code of ['A', 'B', 'C', 'E', 'F']) modelFromPrices[code] = p.priceInclMomsOre;

  let discount: RenderContext['discount'] = null;
  if (c.discount_code_id && supabaseAdmin) {
    const { data } = await supabaseAdmin.from('discount_codes').select('code, kind, value').eq('id', c.discount_code_id).maybeSingle();
    const d = data as { code: string; kind: string; value: number } | null;
    if (d) discount = { code: d.code, description: d.kind === 'percent' ? `${d.value}% rabatt i kassan` : 'Rabatt i kassan' };
  }

  const utmQuery = `utm_source=email&utm_medium=campaign&utm_campaign=${encodeURIComponent(campaignSlug(c.name, c.id))}`;
  return { logoUrl: `${site}/Logo_galler.png`, companyName: brand, companyLine, siteUrl: site, modelFromPrices, discount, utmQuery, previewText: c.preview_text };
}

export interface PreviewBase {
  logoUrl: string; companyName: string; companyLine: string; siteUrl: string; modelFromPrices: Record<string, number>;
}

/** Static render context for the live editor preview (no discount/unsubscribe — supplied client-side). */
export async function getPreviewBase(): Promise<PreviewBase> {
  const c = { id: '', name: '', subject: '', preview_text: '', from_email: '', from_name: '', all_consented: false, segment_ids: [], blocks: [], discount_code_id: null, status: 'draft' } as CampaignRow;
  const b = await baseContext(c);
  return { logoUrl: b.logoUrl, companyName: b.companyName, companyLine: b.companyLine, siteUrl: b.siteUrl, modelFromPrices: b.modelFromPrices };
}

/** Render a campaign for a given unsubscribe token (used by preview + sending). */
export async function renderCampaign(c: CampaignRow, unsubscribeToken: string): Promise<{ html: string; text: string }> {
  const base = await baseContext(c);
  const ctx: RenderContext = { ...base, unsubscribeUrl: `${getSiteUrl()}/avprenumerera/${unsubscribeToken}` };
  return { html: renderCampaignHtml(c.blocks, ctx), text: renderCampaignText(c.blocks, ctx) };
}

export async function sendCampaignTest(id: string, to: string): Promise<{ ok: boolean; dev: boolean; error?: string }> {
  const c = await loadCampaign(id);
  if (!c) return { ok: false, dev: false, error: 'Kampanjen hittades inte.' };
  const provider = getEmailProvider();
  const { html, text } = await renderCampaign(c, 'testtoken');
  const res = await provider.send({ to, subject: `[TEST] ${c.subject || c.name}`, text, html });
  return { ok: res.ok, dev: provider.id === 'dev', error: res.error };
}

/** Send a campaign now, in gentle batches. Idempotent/resumable via campaign_recipients. */
export async function sendCampaignNow(id: string): Promise<{ ok: true; sent: number; failed: number; total: number; dev: boolean } | { ok: false; error: string }> {
  if (!supabaseAdmin) return { ok: false, error: 'Tjänsten är inte tillgänglig.' };
  const c = await loadCampaign(id);
  if (!c) return { ok: false, error: 'Kampanjen hittades inte.' };
  if (c.status === 'sent') return { ok: false, error: 'Kampanjen är redan skickad.' };

  const provider = getEmailProvider();
  const dev = provider.id === 'dev';
  const recipients = await resolveRecipients(c);
  if (recipients.length === 0) return { ok: false, error: 'Inga mottagare matchar.' };

  await supabaseAdmin.from('campaigns').update({ status: 'sending' }).eq('id', id);
  for (const r of recipients) {
    await supabaseAdmin.from('campaign_recipients').upsert({ campaign_id: id, email: r.email, status: 'queued' }, { onConflict: 'campaign_id,email', ignoreDuplicates: true });
  }
  const tokenByEmail = new Map(recipients.map((r) => [r.email.toLowerCase(), r.token]));

  const { data: queued } = await supabaseAdmin.from('campaign_recipients').select('id, email').eq('campaign_id', id).eq('status', 'queued');
  const base = await baseContext(c);
  const site = getSiteUrl();
  let sent = 0, failed = 0, i = 0;
  for (const row of (queued ?? []) as { id: string; email: string }[]) {
    const token = tokenByEmail.get(row.email.toLowerCase()) ?? 'unknown';
    const unsubscribeUrl = `${site}/avprenumerera/${token}?c=${id}`;
    const ctx: RenderContext = { ...base, unsubscribeUrl };
    const html = renderCampaignHtml(c.blocks, ctx);
    const text = renderCampaignText(c.blocks, ctx);
    const res = await provider.send({
      to: row.email, subject: c.subject || c.name, text, html,
      headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    });
    if (res.ok) { sent += 1; await supabaseAdmin.from('campaign_recipients').update({ status: 'sent', sent_at: new Date().toISOString(), message_id: res.id ?? '' }).eq('id', row.id); }
    else { failed += 1; await supabaseAdmin.from('campaign_recipients').update({ status: 'failed', error: res.error ?? '' }).eq('id', row.id); }
    if (++i % 20 === 0) await new Promise((r) => setTimeout(r, 300)); // gentle rate limit
  }

  await supabaseAdmin.from('campaigns').update({ status: 'sent', sent_at: new Date().toISOString(), sent_count: sent, failed_count: failed }).eq('id', id);
  return { ok: true, sent, failed, total: recipients.length, dev };
}
