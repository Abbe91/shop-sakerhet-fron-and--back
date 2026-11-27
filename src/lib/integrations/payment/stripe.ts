import 'server-only';

import Stripe from 'stripe';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getSiteUrl } from '@/lib/siteUrl';
import type { PaymentProvider } from './types';

let client: Stripe | null = null;
/** Lazily create the Stripe client. Null when STRIPE_SECRET_KEY is unset. */
export function stripeClient(): Stripe | null {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  client = new Stripe(key); // use the SDK's pinned API version
  return client;
}

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

/**
 * Stripe adapter — hosted Checkout Session. Payment methods (card + Apple/Google Pay,
 * Swish, Klarna) are enabled in the Stripe Dashboard via dynamic payment methods; Stripe
 * automatically orders them per local rules (for SE: direct options before credit/BNPL),
 * which satisfies the "Swish before Klarna" requirement without hard-coding the order.
 * The order is marked paid ONLY by the webhook, never from the redirect. Idempotency key = order id.
 */
export const stripeProvider: PaymentProvider = {
  id: 'stripe',

  async createPayment(orderId, init) {
    const stripe = stripeClient();
    if (!stripe) throw new Error('Stripe is not configured (STRIPE_SECRET_KEY missing).');

    const site = getSiteUrl();
    const emailParam = init.customerEmail ? `&email=${encodeURIComponent(init.customerEmail)}` : '';

    const session = await stripe.checkout.sessions.create(
      {
        mode: 'payment',
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'sek',
              unit_amount: init.amountOre, // öre maps 1:1 to Stripe's smallest unit
              product_data: { name: `Säkerhetab order ${init.orderNumber}` },
            },
          },
        ],
        customer_email: init.customerEmail,
        client_reference_id: orderId,
        metadata: { orderId, orderNumber: init.orderNumber },
        payment_intent_data: { metadata: { orderId, orderNumber: init.orderNumber } },
        success_url: `${site}/order/${init.orderNumber}?paid=1${emailParam}`,
        cancel_url: `${site}/kassa?avbruten=1`,
      },
      { idempotencyKey: `checkout:${orderId}` },
    );

    if (supabaseAdmin) {
      await supabaseAdmin.from('payments').insert({
        order_id: orderId,
        provider: 'stripe',
        status: 'pending',
        amount_ore: init.amountOre,
        external_ref: session.id,
        idempotency_key: `stripe:${session.id}`,
      });
    }

    return { provider: 'stripe', redirectUrl: session.url ?? undefined };
  },
};

/**
 * Retrieve the authoritative payment status of a Checkout Session from Stripe — used by the
 * admin "sync payment" action to recover from a missed/failed webhook. Returns the session's
 * payment_status ('paid' | 'unpaid' | 'no_payment_required') and the PaymentIntent status.
 */
export interface StripeSessionStatus {
  paymentStatus: string;
  intentStatus: string | null;
  /** PaymentIntent id (for dashboard links / refunds). */
  piId: string | null;
  /** Stripe payment_method_details.type for the charge (card/klarna/swish), when available. */
  method: string | null;
  /** Provider fee in öre, when the balance transaction is available. */
  feeOre: number;
}

export async function getCheckoutSessionStatus(sessionId: string): Promise<StripeSessionStatus | null> {
  const stripe = stripeClient();
  if (!stripe) return null;
  try {
    const s = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['payment_intent.latest_charge.balance_transaction'] });
    const pi = s.payment_intent;
    if (!pi || typeof pi === 'string') {
      return { paymentStatus: s.payment_status, intentStatus: null, piId: null, method: null, feeOre: 0 };
    }
    const charge = pi.latest_charge;
    const chargeObj = charge && typeof charge !== 'string' ? charge : null;
    const method = chargeObj?.payment_method_details?.type ?? null;
    const bt = chargeObj?.balance_transaction;
    const feeOre = bt && typeof bt !== 'string' ? bt.fee : 0;
    return { paymentStatus: s.payment_status, intentStatus: pi.status, piId: pi.id, method, feeOre };
  } catch {
    return null;
  }
}

/** Refund a Stripe payment (full or partial) — used by the admin dashboard. */
export async function refundStripePayment(paymentIntentId: string, amountOre?: number) {
  const stripe = stripeClient();
  if (!stripe) throw new Error('Stripe is not configured.');
  return stripe.refunds.create({
    payment_intent: paymentIntentId,
    ...(amountOre != null ? { amount: amountOre } : {}),
  });
}

/** Refund by Checkout Session id (payments store the session id as external_ref). */
export async function refundStripeBySession(sessionId: string, amountOre?: number): Promise<{ ok: boolean; error?: string }> {
  const stripe = stripeClient();
  if (!stripe) return { ok: false, error: 'Stripe är inte konfigurerat.' };
  try {
    const s = await stripe.checkout.sessions.retrieve(sessionId);
    const piId = typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id;
    if (!piId) return { ok: false, error: 'Ingen betalning att återbetala.' };
    await refundStripePayment(piId, amountOre);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: `Stripe-återbetalning misslyckades: ${String(e)}` };
  }
}
