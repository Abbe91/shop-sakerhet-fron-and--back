import type { PriceCoefficients } from './types';

/**
 * SEED coefficients — the default price inputs, in integer öre.
 *
 * These mirror the main site's current numbers (lib/pricing/costs.ts). In production
 * the admin dashboard edits these in Supabase and the loader overrides these defaults;
 * every change is recorded in price history (Phase 6). Several values are DERIVED and
 * flagged for Peter to confirm — see docs/TODO.md.
 *
 *   Steel kr/m² (excl. moms): 4:832* 6:1145 8:1458 10:1771* 12:2084*   (*derived, step = 313)
 *   Add-ons kr (excl. moms):  lackering 500, galvning 300, extraLack 500,
 *                             gangjarn 473, bygelHang 525, las 1325, vinkelMontering 525
 *   TB 50 %, VAT 25 %, round up to 10 kr.
 */
export const SEED_COEFFICIENTS: PriceCoefficients = {
  steelCostPerM2Ore: {
    4: 83_200, // derived: 6 mm − step — TODO(sakerhetab): confirm with Peter
    6: 114_500,
    8: 145_800,
    10: 177_100, // derived: 8 mm + step
    12: 208_400, // derived: 10 mm + step
  },
  addOnCostOre: {
    lackering: 50_000,
    galvning: 30_000,
    extraLack: 50_000,
    gangjarn: 47_300,
    bygelHang: 52_500,
    las: 132_500,
    vinkelMontering: 52_500,
  },
  tb: 0.5,
  vatRate: 0.25,
  roundToOre: 1_000, // 10 kr
};

/** The step between adjacent thickness prices (öre/m²): 8 mm − 6 mm. */
export const STEEL_STEP_ORE =
  SEED_COEFFICIENTS.steelCostPerM2Ore[8] - SEED_COEFFICIENTS.steelCostPerM2Ore[6];
