'use server';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { getOnlineProvider, stripeConfigured } from '@/lib/integrations/payment';

type Result = { ok: true; redirectUrl: string } | { ok: false; error: string };

/**
 * Re-create a Stripe Checkout Session for an order that's still awaiting payment (the
 * original session expired or the customer abandoned it). Verified by order number + the
 * email the order was placed with. The order is still only marked paid by the webhook.
 */
export async function resumeStripePayment(orderNumber: string, email: string): Promise<Result> {
  if (!supabaseAdmin) return { ok: false, error: 'Tjänsten är inte tillgänglig.' };
  if (!stripeConfigured()) return { ok: false, error: 'Onlinebetalning är inte tillgänglig just nu.' };

  const { data } = await supabaseAdmin
    .from('orders')
    .select('id, order_number, status, total_ore, customer_snapshot')
    .eq('order_number', orderNumber.trim())
    .maybeSingle();
  const o = data as { id: string; order_number: string; status: string; total_ore: number; customer_snapshot: { email?: string } } | null;
  if (!o) return { ok: false, error: 'Ordern hittades inte.' };
  if ((o.customer_snapshot?.email ?? '').toLowerCase() !== email.trim().toLowerCase()) return { ok: false, error: 'Fel e-postadress.' };
  if (o.status !== 'awaiting_payment') return { ok: false, error: 'Ordern väntar inte på betalning.' };

  const r = await getOnlineProvider().createPayment(o.id, { amountOre: o.total_ore, orderNumber: o.order_number, customerEmail: email });
  if (!r.redirectUrl) return { ok: false, error: 'Kunde inte starta betalningen.' };
  return { ok: true, redirectUrl: r.redirectUrl };
}
