import 'server-only';

import { tableRateProvider } from './tableRate';
import type { ShippingProvider } from './types';

export type { Parcel, ShippingAddress, ShippingQuote, ShippingProvider } from './types';

/**
 * Shipping provider registry. Chosen by SHIPPING_PROVIDER env (default table_rate).
 * Real carriers (PostNord/Schenker/DHL/Bring/Budbee) register here in Phase 7.
 */
const PROVIDERS: Record<string, ShippingProvider> = {
  table_rate: tableRateProvider,
};

export function getShippingProvider(): ShippingProvider {
  const id = process.env.SHIPPING_PROVIDER ?? 'table_rate';
  return PROVIDERS[id] ?? tableRateProvider;
}
