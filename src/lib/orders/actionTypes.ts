export interface CheckoutPreview {
  itemCount: number;
  subtotalOre: number;
  shippingOre: number;
  installationOre: number;
  vatOre: number;
  totalOre: number;
  shippingInclOre: number;
  shippingMethod: string | null;
  shippable: boolean;
  installationAvailable: boolean;
  installationArea: string;
  installationPriceOre: number;
}

export type CreateOrderResult =
  | { ok: true; orderNumber: string; redirectUrl?: string; instructions?: string }
  | { ok: false; error: string };
