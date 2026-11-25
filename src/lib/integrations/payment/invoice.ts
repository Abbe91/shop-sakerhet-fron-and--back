import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { invoiceInstructions } from './instructions';
import type { PaymentProvider } from './types';

/** Invoice adapter (business customers, 30 days net at launch). */
export const invoiceProvider: PaymentProvider = {
  id: 'invoice',
  async createPayment(orderId, init) {
    if (supabaseAdmin) {
      await supabaseAdmin.from('payments').insert({
        order_id: orderId,
        provider: 'invoice',
        status: 'pending',
        amount_ore: init.amountOre,
        idempotency_key: `invoice:${orderId}`,
      });
    }
    return {
      provider: 'invoice',
      instructions: invoiceInstructions(init.orderNumber),
    };
  },
};
