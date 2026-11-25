import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';
import { createManualProvider } from './manual';
import { invoiceProvider } from './invoice';
import { stripeProvider, stripeConfigured, refundStripePayment } from './stripe';
import type { PaymentProvider } from './types';

export type { PaymentProvider, PaymentInit, PaymentInitResult } from './types';
export { stripeProvider, stripeConfigured, refundStripePayment };

/** The online payment provider (Stripe). Swappable for Swish Handel / another PSP later. */
export function getOnlineProvider(): PaymentProvider {
  return stripeProvider;
}

async function getBankgiro(): Promise<string> {
  try {
    const supabase = createServerSupabase();
    const { data } = await supabase.from('settings').select('value').eq('key', 'company').maybeSingle();
    return (data as { value: { bankgiro?: string } } | null)?.value?.bankgiro ?? '';
  } catch {
    return '';
  }
}

/**
 * Pick the launch payment provider for a customer type: private → manual bank transfer,
 * business → invoice (30 days net). Chosen by the owner (PLAN.md §8).
 */
export async function getPaymentProviderFor(customerType: string): Promise<PaymentProvider> {
  if (customerType === 'business') return invoiceProvider;
  return createManualProvider(await getBankgiro());
}
