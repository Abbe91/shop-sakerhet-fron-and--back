import type { Ore } from '@/lib/money';
import type { AddOnId, PriceCoefficients, PriceRequest, PriceResponse } from './types';
import { SEED_COEFFICIENTS } from './coefficients';

/** Round n UP to the nearest multiple of step. */
function ceilTo(n: number, step: number): number {
  return Math.ceil(n / step) * step;
}

/**
 * Price incl. moms (öre) for a given set of add-ons. This is the core formula,
 * ported verbatim from the main site but scaled to öre and with injected coefficients:
 *
 *   steel   = areaM2 · steelCostPerM2Ore[thickness]
 *   addOns  = Σ addOnCostOre[id]
 *   cost    = (steel + addOns) · quantity + freight
 *   incl    = ceilTo( cost / (1 − TB) · (1 + VAT), roundToOre )
 */
function inclMomsOreFor(
  addOns: readonly AddOnId[],
  areaM2: number,
  thicknessMm: number,
  quantity: number,
  freightOre: Ore,
  c: PriceCoefficients,
): Ore {
  const steelOre = areaM2 * (c.steelCostPerM2Ore[thicknessMm] ?? 0);
  const addOnOre = addOns.reduce((sum, id) => sum + (c.addOnCostOre[id] ?? 0), 0);
  const costTotalOre = (steelOre + addOnOre) * quantity + freightOre;
  return ceilTo((costTotalOre / (1 - c.tb)) * (1 + c.vatRate), c.roundToOre);
}

/**
 * Compute the customer price for a grille configuration. Pure and deterministic —
 * no DB, no I/O — so it is 100 % unit-testable and safe to run anywhere. The price
 * that is stored or charged must always come from the server (`/api/price`), never
 * from the client.
 *
 * @param coefficients defaults to the seed coefficients; the server passes DB-loaded ones.
 */
export function computePrice(
  req: PriceRequest,
  coefficients: PriceCoefficients = SEED_COEFFICIENTS,
): PriceResponse {
  const areaM2 = (req.widthMm * req.heightMm) / 1_000_000;
  const freightOre = req.freightOre ?? 0;

  const priceInclMomsOre = inclMomsOreFor(
    req.addOns,
    areaM2,
    req.thicknessMm,
    req.quantity,
    freightOre,
    coefficients,
  );
  const priceExMomsOre = Math.round(priceInclMomsOre / (1 + coefficients.vatRate));

  // Deltas: the incl.-moms surcharge for each paid colour/treatment option, computed
  // relative to a base that excludes extraLack and galvning. This makes each delta
  // correct regardless of which options are already selected.
  const base = req.addOns.filter(
    (id): id is AddOnId => id !== 'extraLack' && id !== 'galvning',
  );
  const basePrice = inclMomsOreFor(base, areaM2, req.thicknessMm, req.quantity, freightOre, coefficients);

  return {
    priceInclMomsOre,
    priceExMomsOre,
    vatOre: priceInclMomsOre - priceExMomsOre,
    vatRate: coefficients.vatRate,
    addOns: req.addOns,
    deltas: {
      extraLack:
        inclMomsOreFor([...base, 'extraLack'], areaM2, req.thicknessMm, req.quantity, freightOre, coefficients) -
        basePrice,
      galvning:
        inclMomsOreFor([...base, 'galvning'], areaM2, req.thicknessMm, req.quantity, freightOre, coefficients) -
        basePrice,
    },
  };
}
