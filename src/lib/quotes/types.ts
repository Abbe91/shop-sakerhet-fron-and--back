export type QuoteResult =
  | { ok: true; quoteNumber: string }
  | { ok: false; error: string };
