import type { Ore } from '@/lib/money';

export interface Parcel {
  totalWeightGrams: number;
  maxLengthMm: number;
}

export interface ShippingAddress {
  postcode: string;
  country: string;
}

export interface ShippingQuote {
  /** Price INCL moms, öre. */
  amountInclOre: Ore;
  method: string;
  provider: string;
}

/**
 * ShippingProvider adapter interface (mission §4.1). Today only `quote` is implemented
 * by the table_rate dev adapter; createShipment/getLabel/track/handleWebhook are added
 * when a real carrier (PostNord/Schenker/DHL/Bring/Budbee) is wired in (Phase 7).
 */
export interface ShippingProvider {
  readonly id: string;
  quote(parcel: Parcel, address: ShippingAddress): Promise<ShippingQuote | null>;
}
