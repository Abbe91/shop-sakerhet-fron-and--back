/**
 * Money handling for the shop.
 *
 * HARD RULE (mission §4.1): all money is stored and computed as integer **öre**
 * (1 kr = 100 öre), currency SEK. Never use floats for money. VAT rate is carried
 * per line. These helpers are the only sanctioned way to move between kr and öre and
 * to format amounts for display.
 */

/** An integer number of öre. Use this type at every money boundary. */
export type Ore = number;

const ORE_PER_KRONA = 100;

/** True when a value is a safe integer number of öre. */
export function isOre(value: number): value is Ore {
  return Number.isInteger(value) && Number.isSafeInteger(value);
}

/** Convert kronor (possibly fractional, e.g. 1234.5) to integer öre, rounded. */
export function kronorToOre(kronor: number): Ore {
  return Math.round(kronor * ORE_PER_KRONA);
}

/** Convert integer öre to kronor as a number (for formatting only, never for math). */
export function oreToKronor(ore: Ore): number {
  return ore / ORE_PER_KRONA;
}

/**
 * VAT split for a gross (incl. moms) amount in öre.
 * `rate` is a fraction, e.g. 0.25. Returns integer öre; `net + vat === gross`.
 */
export function vatFromGross(gross: Ore, rate: number): { net: Ore; vat: Ore } {
  const net = Math.round(gross / (1 + rate));
  return { net, vat: gross - net };
}

/** Gross (incl. moms) amount in öre from a net amount and a VAT rate fraction. */
export function grossFromNet(net: Ore, rate: number): Ore {
  return Math.round(net * (1 + rate));
}

const SEK_FORMAT = new Intl.NumberFormat('sv-SE', {
  style: 'currency',
  currency: 'SEK',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Format öre as a Swedish SEK string, e.g. 123450 → "1 234,50 kr". */
export function formatOre(ore: Ore): string {
  return SEK_FORMAT.format(oreToKronor(ore));
}

/** Format öre as whole kronor, e.g. 123400 → "1 234 kr" (prices are rounded to kr). */
export function formatKronor(ore: Ore): string {
  return `${new Intl.NumberFormat('sv-SE').format(Math.round(oreToKronor(ore)))} kr`;
}
