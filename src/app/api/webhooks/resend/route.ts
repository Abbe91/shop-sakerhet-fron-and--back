import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase/admin';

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

// Advance-only ranking so a late "delivered" never downgrades "opened"/"clicked".
const RANK: Record<string, number> = { queued: 0, sent: 1, delivered: 2, opened: 3, clicked: 4 };

export async function POST(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: 'not configured' }, { status: 503 });
  const body = await request.text();
  if (!verify(secret, request.headers, body)) return NextResponse.json({ error: 'invalid signature' }, { status: 400 });

  let event: { type: string; data?: { email_id?: string; to?: string[] } };
  try { event = JSON.parse(body); } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }); }

  // Idempotency via webhook_events (unique provider+key).
  if (supabaseAdmin) {
    const key = request.headers.get('svix-id') ?? crypto.randomUUID();
    const { error } = await supabaseAdmin.from('webhook_events').insert({ provider: 'resend', event_type: event.type, idempotency_key: key, signature_verified: true, payload: event as unknown as Record<string, unknown>, status: 'received' });
    if (error && (error as { code?: string }).code === '23505') return NextResponse.json({ received: true, duplicate: true });
  }

  const emailId = event.data?.email_id ?? '';
  const to = event.data?.to?.[0] ?? '';
  if (supabaseAdmin && emailId) {
    const { data } = await supabaseAdmin.from('campaign_recipients').select('id, status').eq('message_id', emailId).maybeSingle();
    const r = data as { id: string; status: string } | null;
    if (r) {
      const now = new Date().toISOString();
      const setTo = (status: string, extra: Record<string, unknown> = {}) => supabaseAdmin!.from('campaign_recipients').update({ status, ...extra }).eq('id', r.id);
      switch (event.type) {
        case 'email.delivered': if ((RANK[r.status] ?? 0) < RANK.delivered) await setTo('delivered'); break;
        case 'email.opened': if ((RANK[r.status] ?? 0) < RANK.opened) await setTo('opened', { opened_at: now }); break;
        case 'email.clicked': if ((RANK[r.status] ?? 0) < RANK.clicked) await setTo('clicked', { clicked_at: now }); break;
        case 'email.bounced': await setTo('bounced'); break;
        default: break;
      }
    }
  }

  // Hard bounces & complaints → suppress the contact so it's never e-mailed again.
  if (supabaseAdmin && to && (event.type === 'email.bounced' || event.type === 'email.complained')) {
    await supabaseAdmin.from('marketing_contacts').update({ suppressed: true, suppression_reason: event.type.replace('email.', '') }).ilike('email', to);
  }

  return NextResponse.json({ received: true });
}
