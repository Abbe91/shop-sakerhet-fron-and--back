/** Email builder blocks (stored as JSON on the campaign). */
export type Block =
  | { type: 'logo' }
  | { type: 'hero'; imageUrl: string; alt?: string }
  | { type: 'heading'; text: string }
  | { type: 'text'; text: string }
  | { type: 'button'; label: string; url: string }
  | { type: 'models'; codes: string[] }
  | { type: 'discount' }
  | { type: 'footer' };

export type BlockType = Block['type'];

export interface RenderContext {
  logoUrl: string;
  unsubscribeUrl: string;
  companyName: string;
  companyLine: string;            // e.g. "Säkerhetab · info@sakerhetab.se · 031-21 05 10"
  siteUrl: string;
  modelFromPrices: Record<string, number>; // model code → "från" price in öre
  discount?: { code: string; description: string } | null;
  utmQuery?: string;              // appended to button links
  previewText?: string;
}

/** A fresh block of a given type with sensible defaults (for the builder). */
export function newBlock(type: BlockType): Block {
  switch (type) {
    case 'logo': return { type: 'logo' };
    case 'hero': return { type: 'hero', imageUrl: '', alt: '' };
    case 'heading': return { type: 'heading', text: 'Rubrik' };
    case 'text': return { type: 'text', text: 'Din text här.' };
    case 'button': return { type: 'button', label: 'Till butiken', url: '' };
    case 'models': return { type: 'models', codes: ['A', 'B', 'C'] };
    case 'discount': return { type: 'discount' };
    case 'footer': return { type: 'footer' };
  }
}
