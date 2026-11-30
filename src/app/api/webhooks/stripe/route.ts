import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { stripeClient } from '@/lib/integrations/payment/stripe';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { handleStripeEvent } from '@/lib/integrations/payment/stripeEvents';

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

  try {
    await handleStripeEvent(event);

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
