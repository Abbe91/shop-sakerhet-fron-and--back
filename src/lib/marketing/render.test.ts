import { describe, it, expect } from 'vitest';
import { renderCampaignHtml, renderCampaignText } from './render';
import type { Block, RenderContext } from './blocks';

const ctx: RenderContext = {
  logoUrl: 'https://shop.example/logo.png',
  unsubscribeUrl: 'https://shop.example/avprenumerera/TOK',
  companyName: 'Säkerhetab',
  companyLine: 'Säkerhetab · info@sakerhetab.se',
  siteUrl: 'https://shop.example',
  modelFromPrices: { A: 412000 },
  discount: { code: 'BF20', description: '20% i kassan' },
  utmQuery: 'utm_source=email&utm_campaign=test',
  previewText: 'Hej',
};

const blocks: Block[] = [
  { type: 'logo' },
  { type: 'heading', text: 'Black Friday' },
  { type: 'text', text: 'Rad ett\nRad två' },
  { type: 'button', label: 'Köp', url: '{{site}}/konfigurator' },
  { type: 'models', codes: ['A'] },
  { type: 'discount' },
];

describe('renderCampaignHtml', () => {
  const html = renderCampaignHtml(blocks, ctx);
  it('always includes an unsubscribe link (even without a footer block)', () => {
    expect(html).toContain(ctx.unsubscribeUrl);
    expect(html.toLowerCase()).toContain('avprenumerera');
  });
  it('resolves {{site}} and appends UTM on buttons', () => {
    expect(html).toContain('https://shop.example/konfigurator?utm_source=email');
  });
  it('renders the model "från"-price and the discount code', () => {
    expect(html).toContain('Modell A');
    expect(html).toMatch(/från/);
    expect(html).toContain('BF20');
  });
  it('escapes user text', () => {
    const h = renderCampaignHtml([{ type: 'heading', text: '<script>x</script>' }], ctx);
    expect(h).not.toContain('<script>x');
    expect(h).toContain('&lt;script&gt;');
  });
  it('omits the discount block when no discount is set', () => {
    const h = renderCampaignHtml([{ type: 'discount' }], { ...ctx, discount: null });
    expect(h).not.toContain('BF20');
  });
});

describe('renderCampaignText', () => {
  it('includes heading and unsubscribe URL', () => {
    const text = renderCampaignText(blocks, ctx);
    expect(text).toContain('Black Friday');
    expect(text).toContain(ctx.unsubscribeUrl);
  });
});
