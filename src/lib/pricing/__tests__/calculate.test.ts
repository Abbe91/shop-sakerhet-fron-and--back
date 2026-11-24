import { describe, it, expect } from 'vitest';
import { computePrice } from '../calculate';
import { SEED_COEFFICIENTS, STEEL_STEP_ORE } from '../coefficients';
import { ADD_ON_IDS, type PriceCoefficients } from '../types';

// Parity reference values are taken from the main site's verified pricing tests
// (E:\Github\sakerhetAB lib/pricing/__tests__/calculate.test.ts), expressed in öre
// (kr × 100). The formula must stay equivalent.

describe('computePrice — parity with the main site (öre)', () => {
  it('reference: 1000×1200, 6 mm, all 5 add-ons', () => {
    const r = computePrice({
      widthMm: 1000,
      heightMm: 1200,
      thicknessMm: 6,
      quantity: 1,
      addOns: ['vinkelMontering', 'bygelHang', 'las', 'lackering', 'galvning'],
    });
    expect(r.priceInclMomsOre).toBe(1_138_000); // 11 380 kr
    expect(r.priceExMomsOre).toBe(910_400); // 9 104 kr
    expect(r.vatOre).toBe(227_600);
    expect(r.priceInclMomsOre - r.priceExMomsOre).toBe(r.vatOre);
    expect(r.priceInclMomsOre % SEED_COEFFICIENTS.roundToOre).toBe(0);
  });

  it('rounds UP to the nearest 10 kr, not to nearest', () => {
    // exact incl = 1 137 250 öre → ceil to 1000-öre step = 1 138 000
    const r = computePrice({
      widthMm: 1000,
      heightMm: 1200,
      thicknessMm: 6,
      quantity: 1,
      addOns: ['vinkelMontering', 'bygelHang', 'las', 'lackering', 'galvning'],
    });
    expect(r.priceInclMomsOre).toBe(1_138_000);
  });

  it('priceExMomsOre is derived from the rounded incl. price', () => {
    const r = computePrice({
      widthMm: 1000,
      heightMm: 1000,
      thicknessMm: 6,
      quantity: 1,
      addOns: ['lackering'],
    });
    expect(r.priceExMomsOre).toBe(Math.round(r.priceInclMomsOre / 1.25));
  });

  it.each([
    [4, 333_000],
    [6, 412_000],
    [8, 490_000],
    [10, 568_000],
    [12, 646_000],
  ] as const)('%d mm, 1000×1000, lackering → %d öre incl. moms', (mm, expected) => {
    const r = computePrice({ widthMm: 1000, heightMm: 1000, thicknessMm: mm, quantity: 1, addOns: ['lackering'] });
    expect(r.priceInclMomsOre).toBe(expected);
  });

  it('each thickness costs strictly more than the previous', () => {
    const price = (mm: number) =>
      computePrice({ widthMm: 1000, heightMm: 1000, thicknessMm: mm, quantity: 1, addOns: ['lackering'] }).priceInclMomsOre;
    expect(price(4)).toBeLessThan(price(6));
    expect(price(6)).toBeLessThan(price(8));
    expect(price(8)).toBeLessThan(price(10));
    expect(price(10)).toBeLessThan(price(12));
  });

  it('galvning only (no colour) → 362 000 öre', () => {
    const r = computePrice({ widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, addOns: ['galvning'] });
    expect(r.priceInclMomsOre).toBe(362_000);
  });

  it('lackering + extraLack → 537 000 öre', () => {
    const r = computePrice({ widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, addOns: ['lackering', 'extraLack'] });
    expect(r.priceInclMomsOre).toBe(537_000);
  });

  it('lackering + galvning → 487 000 öre', () => {
    const r = computePrice({ widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, addOns: ['lackering', 'galvning'] });
    expect(r.priceInclMomsOre).toBe(487_000);
  });

  it('lackering + extraLack + galvning → 612 000 öre', () => {
    const r = computePrice({ widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, addOns: ['lackering', 'extraLack', 'galvning'] });
    expect(r.priceInclMomsOre).toBe(612_000);
  });

  it('quantity 3 with freight 50 000 öre → 1 359 000 öre', () => {
    const r = computePrice({
      widthMm: 1000,
      heightMm: 1000,
      thicknessMm: 6,
      quantity: 3,
      addOns: ['lackering'],
      freightOre: 50_000,
    });
    expect(r.priceInclMomsOre).toBe(1_359_000);
  });

  it('every add-on increases the price', () => {
    const base = computePrice({ widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, addOns: [] }).priceInclMomsOre;
    for (const addOn of ADD_ON_IDS) {
      const withAddon = computePrice({
        widthMm: 1000,
        heightMm: 1000,
        thicknessMm: 6,
        quantity: 1,
        addOns: [addOn],
      }).priceInclMomsOre;
      expect(withAddon).toBeGreaterThan(base);
    }
  });

  it('price incl. moms is always a multiple of the rounding step', () => {
    for (const thickness of [4, 6, 8, 10, 12] as const) {
      const r = computePrice({ widthMm: 750, heightMm: 950, thicknessMm: thickness, quantity: 1, addOns: ['lackering', 'gangjarn'] });
      expect(r.priceInclMomsOre % SEED_COEFFICIENTS.roundToOre).toBe(0);
    }
  });
});

describe('computePrice — deltas', () => {
  it('deltas.extraLack = 125 000 öre, deltas.galvning = 75 000 öre (1000×1000)', () => {
    const r = computePrice({ widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, addOns: ['lackering'] });
    expect(r.deltas.extraLack).toBe(125_000);
    expect(r.deltas.galvning).toBe(75_000);
  });

  it('deltas are independent of which options are already selected', () => {
    const withExtra = computePrice({ widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, addOns: ['lackering', 'extraLack'] });
    const withGalv = computePrice({ widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, addOns: ['lackering', 'galvning'] });
    expect(withExtra.deltas.extraLack).toBe(withGalv.deltas.extraLack);
    expect(withExtra.deltas.galvning).toBe(withGalv.deltas.galvning);
  });
});

describe('computePrice — defaults and missing coefficients', () => {
  it('uses the seed coefficients when none are passed', () => {
    const explicit = computePrice({ widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, addOns: ['lackering'] }, SEED_COEFFICIENTS);
    const defaulted = computePrice({ widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, addOns: ['lackering'] });
    expect(defaulted.priceInclMomsOre).toBe(explicit.priceInclMomsOre);
  });

  it('treats an unknown thickness / add-on as 0 cost (?? 0 fallback)', () => {
    const emptyCoeffs: PriceCoefficients = {
      ...SEED_COEFFICIENTS,
      steelCostPerM2Ore: {}, // thickness 6 missing → steel 0
      addOnCostOre: {} as PriceCoefficients['addOnCostOre'], // add-on missing → 0
    };
    const r = computePrice(
      { widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, addOns: ['lackering'] },
      emptyCoeffs,
    );
    expect(r.priceInclMomsOre).toBe(0);
    expect(r.priceExMomsOre).toBe(0);
  });

  it('respects a custom VAT rate and margin', () => {
    const noMarginNoVat: PriceCoefficients = { ...SEED_COEFFICIENTS, tb: 0, vatRate: 0, roundToOre: 1 };
    const r = computePrice(
      { widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, addOns: [] },
      noMarginNoVat,
    );
    // area 1 m² × 114 500 öre, no add-ons, no margin, no VAT, round to 1 öre.
    expect(r.priceInclMomsOre).toBe(114_500);
    expect(r.vatOre).toBe(0);
  });
});

describe('coefficients', () => {
  it('STEEL_STEP_ORE is the 6→8 mm delta (31 300 öre/m²)', () => {
    expect(STEEL_STEP_ORE).toBe(31_300);
  });

  it('derived thicknesses follow the step rule', () => {
    const s = SEED_COEFFICIENTS.steelCostPerM2Ore;
    expect(s[10]).toBe(s[8] + STEEL_STEP_ORE);
    expect(s[12]).toBe(s[10] + STEEL_STEP_ORE);
    expect(s[4]).toBe(s[6] - STEEL_STEP_ORE);
  });
});
