import { describe, it, expect, afterAll } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  recordConsent, getConsentStatus, unsubscribeByEmail,
  startDoubleOptIn, confirmDoubleOptIn, unsubscribeByToken, resubscribeByToken,
} from '@/lib/marketing/consent';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;
const admin = supabaseAdmin!;
const stamp = Date.now();
const e1 = `consent-a-${stamp}@example.com`;
const e2 = `consent-b-${stamp}@example.com`;
const e3 = `consent-c-${stamp}@example.com`;
const emails = [e1, e2, e3];

async function tokenFor(email: string): Promise<string> {
  const { data } = await admin.from('marketing_contacts').select('unsubscribe_token').ilike('email', email).single();
  return (data as { unsubscribe_token: string }).unsubscribe_token;
}

describe.skipIf(!RUN)('marketing consent — live DB', () => {
  afterAll(async () => {
    await admin.from('marketing_consent_events').delete().in('email', emails);
    await admin.from('marketing_contacts').delete().in('email', emails);
  });

  it('explicit consent subscribes and logs a proof event', async () => {
    await recordConsent({ email: e1, name: 'A', source: 'checkout', ip: '1.2.3.4' });
    expect(await getConsentStatus(e1)).toBe('subscribed');
    const { data } = await admin.from('marketing_consent_events').select('type, source').eq('email', e1);
    expect((data ?? []).some((r) => (r as { type: string }).type === 'subscribe')).toBe(true);
  });

  it('unsubscribe is immediate and re-subscribe works via token', async () => {
    await unsubscribeByEmail(e1);
    expect(await getConsentStatus(e1)).toBe('unsubscribed');
    const tok = await tokenFor(e1);
    await resubscribeByToken(tok);
    expect(await getConsentStatus(e1)).toBe('subscribed');
    // token-based one-click unsubscribe
    await unsubscribeByToken(tok);
    expect(await getConsentStatus(e1)).toBe('unsubscribed');
  });

  it('double opt-in stays pending until confirmed', async () => {
    const res = await startDoubleOptIn(e2, 'B');
    expect(res && 'token' in res).toBe(true);
    expect(await getConsentStatus(e2)).toBe('pending');
    const token = (res as { token: string }).token;
    const confirmed = await confirmDoubleOptIn(token);
    expect(confirmed.ok).toBe(true);
    expect(await getConsentStatus(e2)).toBe('subscribed');
  });

  it('suppressed contacts are never (re)subscribed', async () => {
    await admin.from('marketing_contacts').insert({ email: e3, consent_status: 'unsubscribed', suppressed: true, suppression_reason: 'test' });
    await recordConsent({ email: e3, source: 'checkout' });
    expect(await getConsentStatus(e3)).toBe('unsubscribed');
    const r = await startDoubleOptIn(e3);
    expect(r).toBeNull();
  });
});
