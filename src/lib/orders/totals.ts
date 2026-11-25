import { vatFromGross, type Ore } from '@/lib/money';

export interface OrderLineInput {
  unitInclMomsOre: Ore;
  unitExMomsOre: Ore;
  quantity: number;
}

export interface OrderTotals {
  /** Grilles, EX moms. */
  subtotalOre: Ore;
  /** Shipping, EX moms. */
  shippingOre: Ore;
  /** Installation, EX moms. */
  installationOre: Ore;
  /** All-in VAT (grilles + shipping + installation). */
  vatOre: Ore;
  /** Grand total, INCL moms. */
  totalOre: Ore;
}

/**
 * Compute order totals in öre. Grille lines carry their own per-line VAT (incl−ex);
 * shipping and installation are given INCL moms and split here. Component columns are
 * stored EX moms; `vatOre` is the all-in VAT; `totalOre` is the incl-moms grand total.
 */
export function computeOrderTotals(
  lines: OrderLineInput[],
  shippingInclOre: Ore,
  installationInclOre: Ore,
  vatRate: number,
): OrderTotals {
  let subtotalOre = 0;
  let grilleVat = 0;
  for (const l of lines) {
    subtotalOre += l.unitExMomsOre * l.quantity;
    grilleVat += (l.unitInclMomsOre - l.unitExMomsOre) * l.quantity;
  }

  const ship = vatFromGross(shippingInclOre, vatRate);
  const inst = vatFromGross(installationInclOre, vatRate);

  const vatOre = grilleVat + ship.vat + inst.vat;
  const shippingOre = ship.net;
  const installationOre = inst.net;
  const totalOre = subtotalOre + shippingOre + installationOre + vatOre;

  return { subtotalOre, shippingOre, installationOre, vatOre, totalOre };
}
