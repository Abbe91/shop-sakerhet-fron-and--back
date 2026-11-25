import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { manualInstructions } from './instructions';
import type { PaymentProvider } from './types';

/** Manual bank-transfer adapter (private customers at launch). */
export function createManualProvider(bankgiro: string): PaymentProvider {
  return {
    id: 'manual',
    async createPayment(orderId, init) {
      if (supabaseAdmin) {
        await supabaseAdmin.from('payments').insert({
          order_id: orderId,
          provider: 'manual',
          status: 'pending',
          amount_ore: init.amountOre,
          idempotency_key: `manual:${orderId}`,
        });
      }
      return {
        provider: 'manual',
        instructions: manualInstructions(init.amountOre, init.orderNumber, bankgiro),
      };
    },
  };
}
