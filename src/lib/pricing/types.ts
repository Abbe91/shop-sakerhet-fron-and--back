/**
 * Pricing types. Ported from the main site (E:\Github\sakerhetAB lib/pricing) — the
 * single source of truth for the price formula — but money is in integer **öre** and
 * the coefficients are injected (loaded from the DB) instead of hard-coded constants.
 */
import type { Ore } from '@/lib/money';

/** The priced add-ons. Same taxonomy as the main site so the formula stays equivalent.
 *  Mapped from the configurator's semantic options:
 *    gangjarn        = gångjärn (hinge set, for öppningsbart)
 *    bygelHang       = bygel/hänglåsbeslag (padlock brackets)
 *    las             = cylinderlås
 *    vinkelMontering = vinkelbeslag (smyg/reveal mounting)
 *    lackering       = pulverlackering (standard colour)
 *    extraLack       = annan RAL-färg (non-standard colour surcharge)
 *    galvning        = varmförzinkning + pulverlack
 */
export const ADD_ON_IDS = [
  'lackering',
  'galvning',
  'extraLack',
  'gangjarn',
  'bygelHang',
  'las',
  'vinkelMontering',
] as const;

export type AddOnId = (typeof ADD_ON_IDS)[number];

/** Valid plate thicknesses in mm (all models). Owner-confirmed 2026-11-24. */
export const VALID_THICKNESSES = [4, 6, 8, 10, 12] as const;
export type ThicknessMm = (typeof VALID_THICKNESSES)[number];

/** Default grille size limits (mm). Per-model overrides live in the `models` table. */
export const GRILLE_LIMITS = {
  minWidthMm: 200,
  maxWidthMm: 3000,
  minHeightMm: 200,
  maxHeightMm: 2600,
  maxQuantity: 1000,
} as const;

/**
 * Pricing coefficients — the editable inputs to the formula. In production these are
 * loaded from Supabase (`thickness_prices`, `extras`, `price_settings`). All money is öre.
 */
export interface PriceCoefficients {
  /** Steel plate cost per m² (excl. moms) by thickness, in öre. */
  steelCostPerM2Ore: Record<number, Ore>;
  /** Fixed add-on cost per grille (excl. moms), in öre. */
  addOnCostOre: Record<AddOnId, Ore>;
  /** Contribution margin (TB) as a share of price excl. moms, e.g. 0.5. */
  tb: number;
  /** VAT rate as a fraction, e.g. 0.25. */
  vatRate: number;
  /** Round the customer price (incl. moms) UP to the nearest this-many öre, e.g. 1000 = 10 kr. */
  roundToOre: Ore;
}

export interface PriceRequest {
  widthMm: number;
  heightMm: number;
  thicknessMm: number;
  quantity: number;
  addOns: readonly AddOnId[];
  /** Freight in öre (incl. in the margin+VAT calculation, matching the main site). */
  freightOre?: Ore;
}

export interface PriceDeltas {
  /** Extra incl. moms (öre) when annan RAL-färg (extraLack) is chosen. */
  extraLack: Ore;
  /** Extra incl. moms (öre) when galvning + pulverlack is chosen. */
  galvning: Ore;
}

export interface PriceResponse {
  /** Customer price incl. moms, öre (rounded up to roundToOre). */
  priceInclMomsOre: Ore;
  /** Customer price excl. moms, öre (derived from the rounded incl. price). */
  priceExMomsOre: Ore;
  /** VAT amount, öre (priceInclMomsOre − priceExMomsOre). */
  vatOre: Ore;
  /** VAT rate used, fraction. */
  vatRate: number;
  addOns: readonly AddOnId[];
  deltas: PriceDeltas;
}
