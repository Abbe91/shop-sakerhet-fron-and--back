import { formatKronor } from '@/lib/money';
import type { Block, RenderContext } from './blocks';

const RED = '#C1121F';
const INK = '#1a1a1a';
const MUTE = '#6b7280';

function esc(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function withUtm(url: string, utm: string | undefined, siteUrl: string): string {
  const resolved = (url || '').replace(/\{\{site\}\}/g, siteUrl);
  if (!resolved) return '#';
  if (!utm) return resolved;
  return resolved + (resolved.includes('?') ? '&' : '?') + utm;
}

function renderBlock(b: Block, ctx: RenderContext): string {
  switch (b.type) {
    case 'logo':
      return `<tr><td style="padding:24px 24px 8px;text-align:center"><img src="${esc(ctx.logoUrl)}" alt="${esc(ctx.companyName)}" height="48" style="height:48px"></td></tr>`;
    case 'hero':
      return b.imageUrl ? `<tr><td style="padding:8px 24px"><img src="${esc(b.imageUrl)}" alt="${esc(b.alt ?? '')}" width="552" style="width:100%;max-width:552px;border-radius:8px;display:block"></td></tr>` : '';
    case 'heading':
      return `<tr><td style="padding:16px 24px 4px;font:700 24px/1.3 Arial,sans-serif;color:${INK}">${esc(b.text)}</td></tr>`;
    case 'text':
      return `<tr><td style="padding:6px 24px;font:400 15px/1.6 Arial,sans-serif;color:${INK}">${esc(b.text).replace(/\n/g, '<br>')}</td></tr>`;
    case 'button': {
      const href = esc(withUtm(b.url, ctx.utmQuery, ctx.siteUrl));
      return `<tr><td style="padding:16px 24px"><a href="${href}" style="background:${RED};color:#fff;text-decoration:none;font:700 15px Arial,sans-serif;padding:12px 22px;border-radius:8px;display:inline-block">${esc(b.label)}</a></td></tr>`;
    }
    case 'models': {
      const cards = b.codes.map((code) => {
        const ore = ctx.modelFromPrices[code];
        const price = ore != null ? `från ${formatKronor(ore)}` : '';
        const href = esc(withUtm(`${ctx.siteUrl}/modeller`, ctx.utmQuery, ctx.siteUrl));
        return `<td style="padding:8px;vertical-align:top;width:33%"><a href="${href}" style="text-decoration:none;color:${INK}"><div style="border:1px solid #e5e7eb;border-radius:8px;padding:14px;text-align:center"><div style="font:700 16px Arial,sans-serif">Modell ${esc(code)}</div><div style="font:400 13px Arial,sans-serif;color:${MUTE};margin-top:4px">${price}</div></div></a></td>`;
      }).join('');
      return `<tr><td style="padding:8px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${cards}</tr></table></td></tr>`;
    }
    case 'discount':
      if (!ctx.discount) return '';
      return `<tr><td style="padding:12px 24px"><div style="border:2px dashed ${RED};border-radius:8px;padding:16px;text-align:center"><div style="font:400 13px Arial,sans-serif;color:${MUTE}">${esc(ctx.discount.description || 'Använd koden i kassan')}</div><div style="font:700 22px Arial,sans-serif;color:${RED};letter-spacing:2px;margin-top:4px">${esc(ctx.discount.code)}</div></div></td></tr>`;
    case 'footer':
      return `<tr><td style="padding:24px;border-top:1px solid #e5e7eb;font:400 12px/1.6 Arial,sans-serif;color:${MUTE};text-align:center">${esc(ctx.companyLine)}<br><a href="${esc(ctx.unsubscribeUrl)}" style="color:${MUTE};text-decoration:underline">Avprenumerera</a></td></tr>`;
  }
}

/** Render campaign blocks to a full responsive HTML e-mail. Pure (usable for live preview). */
export function renderCampaignHtml(blocks: Block[], ctx: RenderContext): string {
  const hasFooter = blocks.some((b) => b.type === 'footer');
  const all = hasFooter ? blocks : [...blocks, { type: 'footer' } as Block];
  const body = all.map((b) => renderBlock(b, ctx)).join('');
  const preview = ctx.previewText ? `<div style="display:none;max-height:0;overflow:hidden">${esc(ctx.previewText)}</div>` : '';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#f3f4f6;padding:16px">${preview}<table role="presentation" align="center" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:12px;overflow:hidden">${body}</table></body></html>`;
}

/** Plain-text fallback. */
export function renderCampaignText(blocks: Block[], ctx: RenderContext): string {
  const lines: string[] = [];
  for (const b of blocks) {
    if (b.type === 'heading') lines.push(b.text, '');
    else if (b.type === 'text') lines.push(b.text, '');
    else if (b.type === 'button') lines.push(`${b.label}: ${withUtm(b.url, ctx.utmQuery, ctx.siteUrl)}`, '');
    else if (b.type === 'discount' && ctx.discount) lines.push(`Rabattkod: ${ctx.discount.code}`, '');
  }
  lines.push('', ctx.companyLine, `Avprenumerera: ${ctx.unsubscribeUrl}`);
  return lines.join('\n');
}
