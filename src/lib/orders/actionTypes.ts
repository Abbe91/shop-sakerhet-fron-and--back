export interface CheckoutPreview {
  itemCount: number;
  subtotalOre: number;
  shippingOre: number;
  installationOre: number;
  discountOre: number;
  vatOre: number;
  totalOre: number;
  shippingInclOre: number;
  shippingMethod: string | null;
  shippable: boolean;
  installationAvailable: boolean;
  installationArea: string;
  installationPriceOre: number;
  /** The redeemed code (empty if none applied). */
  discountCode: string;
  /** INCL-moms discount applied (0 if none/invalid). */
  discountInclOre: number;
  /** Why a supplied code was rejected (null if none/valid). */
  discountReason: string | null;
}

export type CreateOrderResult =
  | { ok: true; orderNumber: string; redirectUrl?: string; instructions?: string }
  | { ok: false; error: string };
