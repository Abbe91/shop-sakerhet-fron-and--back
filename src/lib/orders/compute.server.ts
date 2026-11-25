import 'server-only';

import { loadCoefficients } from '@/lib/pricing/loadCoefficients.server';
import { computePrice } from '@/lib/pricing/calculate';
import { getShippingProvider } from '@/lib/integrations/shipping';
import { estimateWeightGrams } from '@/lib/integrations/shipping/weight';
import { getInstallationConfig } from '@/lib/installation.server';
import { isInstallationArea } from '@/lib/installation';
import { computeOrderTotals, type OrderTotals } from './totals';
import type { CheckoutItemInput } from './checkoutSchema';

export interface ComputedLine {
  item: CheckoutItemInput;
  unitInclOre: number;
  unitExOre: number;
  lineTotalOre: number;
}

export interface CheckoutComputation {
  lines: ComputedLine[];
  shippingInclOre: number;
  shippingMethod: string | null;
  shippable: boolean;
  installationAvailable: boolean;
  installationArea: string;
  installationPriceOre: number;
  installationInclOre: number;
  vatRate: number;
  totals: OrderTotals;
}

/**
 * Recompute an entire checkout SERVER-SIDE from the raw item configs — the only
 * authoritative source of prices, shipping and totals (never trust client amounts).
 * Shared by the checkout preview and the order-placement action.
 */
export async function computeCheckout(
  items: CheckoutItemInput[],
  postcode: string,
  wantsInstallation: boolean,
): Promise<CheckoutComputation> {
  const coeffs = await loadCoefficients();

  const lines: ComputedLine[] = items.map((item) => {
    const p = computePrice(
      {
        widthMm: item.widthMm,
        heightMm: item.heightMm,
        thicknessMm: item.thicknessMm,
        quantity: 1,
        addOns: item.addOns,
      },
      coeffs,
    );
    return {
      item,
      unitInclOre: p.priceInclMomsOre,
      unitExOre: p.priceExMomsOre,
      lineTotalOre: p.priceInclMomsOre * item.quantity,
    };
  });

  const totalWeightGrams = items.reduce(
    (s, i) => s + estimateWeightGrams(i.widthMm, i.heightMm, i.thicknessMm, i.quantity),
    0,
  );
  const maxLengthMm = Math.max(...items.map((i) => Math.max(i.widthMm, i.heightMm)));

  const ship = await getShippingProvider().quote(
    { totalWeightGrams, maxLengthMm },
    { postcode, country: 'SE' },
  );

  const inst = await getInstallationConfig();
  const installationAvailable = isInstallationArea(postcode, inst);
  const installationInclOre = wantsInstallation && installationAvailable ? inst.priceOre : 0;
  const shippingInclOre = ship?.amountInclOre ?? 0;

  const totals = computeOrderTotals(
    lines.map((l) => ({
      unitInclMomsOre: l.unitInclOre,
      unitExMomsOre: l.unitExOre,
      quantity: l.item.quantity,
    })),
    shippingInclOre,
    installationInclOre,
    coeffs.vatRate,
  );

  return {
    lines,
    shippingInclOre,
    shippingMethod: ship?.method ?? null,
    shippable: ship != null,
    installationAvailable,
    installationArea: inst.label,
    installationPriceOre: inst.priceOre,
    installationInclOre,
    vatRate: coeffs.vatRate,
    totals,
  };
}
