import { describe, it, expect, afterAll } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { sendCampaignNow, resolveRecipients } from '@/lib/marketing/send';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin && !process.env.RESEND_API_KEY;
const admin = supabaseAdmin!;
const stamp = Date.now();
const email = `camp-${stamp}@example.com`;
let campaignId = '';

describe.skipIf(!RUN)('campaign send (dev provider) — live DB', () => {
  afterAll(async () => {
    if (campaignId) { await admin.from('campaign_recipients').delete().eq('campaign_id', campaignId); await admin.from('campaigns').delete().eq('id', campaignId); }
    await admin.from('marketing_consent_events').delete().eq('email', email);
    await admin.from('marketing_contacts').delete().eq('email', email);
  });

  it('resolves eligible recipients and marks them sent in dev mode', async () => {
    await admin.from('marketing_contacts').insert({ email, name: 'Camp', consent_status: 'subscribed' });
    const { data } = await admin.from('campaigns').insert({
      name: 'Test Camp', subject: 'Hej', all_consented: true,
      blocks: [{ type: 'heading', text: 'Hej' }, { type: 'text', text: 'Test' }],
    }).select('id').single();
    campaignId = (data as { id: string }).id;

    const recips = await resolveRecipients({ all_consented: true, segment_ids: [] });
    expect(recips.some((r) => r.email.toLowerCase() === email)).toBe(true);

    const res = await sendCampaignNow(campaignId);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.dev).toBe(true);
    expect(res.sent).toBeGreaterThanOrEqual(1);

    const { data: rr } = await admin.from('campaign_recipients').select('status').eq('campaign_id', campaignId).ilike('email', email).single();
    expect((rr as { status: string }).status).toBe('sent');
    const { data: camp } = await admin.from('campaigns').select('status').eq('id', campaignId).single();
    expect((camp as { status: string }).status).toBe('sent');
  });

  it('refuses to re-send an already-sent campaign', async () => {
    const res = await sendCampaignNow(campaignId);
    expect(res.ok).toBe(false);
  });
});
