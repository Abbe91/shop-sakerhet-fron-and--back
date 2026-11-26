import 'server-only';

import { loadCoefficients } from '@/lib/pricing/loadCoefficients.server';
import { computePrice } from '@/lib/pricing/calculate';
import { getShippingProvider } from '@/lib/integrations/shipping';
import { estimateWeightGrams } from '@/lib/integrations/shipping/weight';
import { getInstallationConfig } from '@/lib/installation.server';
import { isInstallationArea } from '@/lib/installation';
import { computeOrderTotals, type OrderTotals } from './totals';
import { validateDiscount, computeDiscountInclOre, type AppliedDiscount } from './discounts.server';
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
  /** The redeemed code (empty if none applied). */
  discountCode: string;
  /** INCL-moms discount applied to the goods (0 if none/invalid). */
  discountInclOre: number;
  /** Why a supplied code was rejected (null if none supplied or it was valid). */
  discountReason: string | null;
  /** The validated discount, for callers that need to record usage. */
  appliedDiscount: AppliedDiscount | null;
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
  opts: { customerType?: 'private' | 'business'; discountCode?: string } = {},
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

  // Discount — validated server-side against the goods (grille) subtotal, incl. moms.
  const goodsInclOre = lines.reduce((s, l) => s + l.lineTotalOre, 0);
  let discountCode = '';
  let discountInclOre = 0;
  let discountReason: string | null = null;
  let appliedDiscount: AppliedDiscount | null = null;
  if (opts.discountCode && opts.discountCode.trim()) {
    const v = await validateDiscount(opts.discountCode, opts.customerType ?? 'private');
    if (v.ok) {
      appliedDiscount = v.discount;
      discountInclOre = computeDiscountInclOre(v.discount, goodsInclOre);
      discountCode = v.discount.code;
    } else {
      discountReason = v.reason;
    }
  }

  const totals = computeOrderTotals(
    lines.map((l) => ({
      unitInclMomsOre: l.unitInclOre,
      unitExMomsOre: l.unitExOre,
      quantity: l.item.quantity,
    })),
    shippingInclOre,
    installationInclOre,
    coeffs.vatRate,
    discountInclOre,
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
    discountCode,
    discountInclOre,
    discountReason,
    appliedDiscount,
    totals,
  };
}
