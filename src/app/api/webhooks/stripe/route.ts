import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { stripeClient } from '@/lib/integrations/payment/stripe';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { markOrderPaid, markPaymentFailed, markPaymentCanceled, markOrderRefunded } from '@/lib/orders/payment.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Stripe webhook. Verifies the signature, is idempotent via webhook_events (unique on
 * event id), and marks an order paid ONLY here — never from the client redirect.
 * Handles succeeded / failed / canceled / refunded.
 */
export async function POST(request: Request) {
  const stripe = stripeClient();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) {
    return NextResponse.json({ error: 'Stripe not configured' }, { status: 503 });
  }

  const sig = request.headers.get('stripe-signature');
  const raw = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, sig ?? '', secret);
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  // Idempotency: first writer wins. A duplicate event id → already handled, ack 200.
  if (supabaseAdmin) {
    const { error } = await supabaseAdmin.from('webhook_events').insert({
      provider: 'stripe',
      event_type: event.type,
      idempotency_key: event.id,
      signature_verified: true,
      payload: event as unknown as Record<string, unknown>,
      status: 'received',
    });
    if (error) {
      // 23505 = unique_violation → already processed.
      if ((error as { code?: string }).code === '23505') return NextResponse.json({ received: true, duplicate: true });
      return NextResponse.json({ error: 'store failed' }, { status: 500 });
    }
  }

  const orderIdOf = (meta?: Stripe.Metadata | null, ref?: string | null) => meta?.orderId ?? ref ?? null;

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        // Synchronous methods (card) are paid here. Async methods (Klarna, Swish, bank
        // debits) complete LATER via checkout.session.async_payment_succeeded — don't mark
        // paid unless payment_status is already 'paid'.
        const s = event.data.object as Stripe.Checkout.Session;
        if (s.payment_status === 'paid') {
          const orderId = orderIdOf(s.metadata, s.client_reference_id);
          if (orderId) await markOrderPaid(orderId);
        }
        break;
      }
      case 'checkout.session.async_payment_succeeded': {
        // Klarna / other delayed methods confirmed.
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

    if (supabaseAdmin) {
      await supabaseAdmin.from('webhook_events').update({ status: 'processed', processed_at: new Date().toISOString() }).eq('provider', 'stripe').eq('idempotency_key', event.id);
    }
  } catch (e) {
    if (supabaseAdmin) {
      await supabaseAdmin.from('webhook_events').update({ status: 'failed', error: String(e) }).eq('provider', 'stripe').eq('idempotency_key', event.id);
    }
    return NextResponse.json({ error: 'processing failed' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
