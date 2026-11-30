import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { handleResendEvent, type ResendEvent } from '@/lib/integrations/email/resendEvents';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Verify a Svix (Resend) webhook signature manually (avoids adding the svix dependency). */
function verify(secret: string, headers: Headers, body: string): boolean {
  const id = headers.get('svix-id'); const ts = headers.get('svix-timestamp'); const sig = headers.get('svix-signature');
  if (!id || !ts || !sig) return false;
  try {
    const key = Buffer.from((secret.startsWith('whsec_') ? secret.slice(6) : secret), 'base64');
    const expected = crypto.createHmac('sha256', key).update(`${id}.${ts}.${body}`).digest('base64');
    const exp = Buffer.from(expected);
    return sig.split(' ').some((part) => {
      const v = part.split(',')[1];
      if (!v) return false;
      const got = Buffer.from(v);
      return got.length === exp.length && crypto.timingSafeEqual(got, exp);
    });
  } catch { return false; }
}

export async function POST(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: 'not configured' }, { status: 503 });
  const body = await request.text();
  if (!verify(secret, request.headers, body)) return NextResponse.json({ error: 'invalid signature' }, { status: 400 });

  let event: ResendEvent;
  try { event = JSON.parse(body); } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }); }

  // Idempotency via webhook_events (unique provider+key).
  if (supabaseAdmin) {
    const key = request.headers.get('svix-id') ?? crypto.randomUUID();
    const { error } = await supabaseAdmin.from('webhook_events').insert({ provider: 'resend', event_type: event.type, idempotency_key: key, signature_verified: true, payload: event as unknown as Record<string, unknown>, status: 'received' });
    if (error && (error as { code?: string }).code === '23505') return NextResponse.json({ received: true, duplicate: true });
  }

  await handleResendEvent(event);
  if (supabaseAdmin) {
    await supabaseAdmin.from('webhook_events').update({ status: 'processed', processed_at: new Date().toISOString() }).eq('provider', 'resend').eq('idempotency_key', request.headers.get('svix-id') ?? '');
  }
  return NextResponse.json({ received: true });
}
