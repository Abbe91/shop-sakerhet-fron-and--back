import 'server-only';

import type Stripe from 'stripe';
import { markOrderPaid, markPaymentFailed, markPaymentCanceled, markOrderRefunded } from '@/lib/orders/payment.server';

const orderIdOf = (meta?: Stripe.Metadata | null, ref?: string | null): string | null => meta?.orderId ?? ref ?? null;

/**
 * Apply a Stripe event to our order state. Idempotent (markOrderPaid only advances from
 * awaiting_payment/placed), so it's safe to call from the live webhook AND from an admin replay.
 */
export async function handleStripeEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case 'checkout.session.completed': {
      // Synchronous methods (card) are paid here; async (Klarna/Swish) confirm later.
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.payment_status === 'paid') {
        const orderId = orderIdOf(s.metadata, s.client_reference_id);
        if (orderId) await markOrderPaid(orderId);
      }
      break;
    }
    case 'checkout.session.async_payment_succeeded': {
      const s = event.data.object as Stripe.Checkout.Session;
      const orderId = orderIdOf(s.metadata, s.client_reference_id);
      if (orderId) await markOrderPaid(orderId);
      break;
    }
    case 'checkout.session.async_payment_failed': {
      const s = event.data.object as Stripe.Checkout.Session;
      const orderId = orderIdOf(s.metadata, s.client_reference_id);
      if (orderId) await markPaymentFailed(orderId);
      break;
    }
    case 'payment_intent.succeeded': {
      const pi = event.data.object as Stripe.PaymentIntent;
      const orderId = orderIdOf(pi.metadata);
      if (orderId) await markOrderPaid(orderId);
      break;
    }
    case 'payment_intent.payment_failed': {
      const pi = event.data.object as Stripe.PaymentIntent;
      const orderId = orderIdOf(pi.metadata);
      if (orderId) await markPaymentFailed(orderId);
      break;
    }
    case 'checkout.session.expired':
    case 'payment_intent.canceled': {
      const obj = event.data.object as Stripe.Checkout.Session | Stripe.PaymentIntent;
      const orderId = orderIdOf(obj.metadata, 'client_reference_id' in obj ? obj.client_reference_id : null);
      if (orderId) await markPaymentCanceled(orderId);
      break;
    }
    case 'charge.refunded': {
      const charge = event.data.object as Stripe.Charge;
      const orderId = orderIdOf(charge.metadata);
      if (orderId) await markOrderRefunded(orderId);
      break;
    }
    default:
      break;
  }
}
