import { describe, it, expect, afterAll } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getCampaignAttribution } from '@/lib/admin/campaigns';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;
const admin = supabaseAdmin!;
const stamp = Date.now();
const name = `Attr Test ${stamp}`;
const slug = `attr-test-${stamp}`;
let campaignId = '';
let orderId = '';

describe.skipIf(!RUN)('campaign attribution — live DB', () => {
  afterAll(async () => {
    if (orderId) await admin.from('orders').delete().eq('id', orderId);
    if (campaignId) await admin.from('campaigns').delete().eq('id', campaignId);
  });

  it('attributes a paid order tagged with the campaign UTM slug within the window', async () => {
    const { data: c } = await admin.from('campaigns').insert({ name, status: 'sent', sent_at: new Date().toISOString() }).select('id').single();
    campaignId = (c as { id: string }).id;

    const { data: o } = await admin.from('orders').insert({
      type: 'private', status: 'paid', customer_snapshot: { email: `attr-${stamp}@example.com` },
      total_ore: 500000, vat_ore: 100000, utm_campaign: slug, placed_at: new Date().toISOString(),
    }).select('id').single();
    orderId = (o as { id: string }).id;

    const attr = await getCampaignAttribution(campaignId);
    expect(attr.orders).toBe(1);
    expect(attr.revenueOre).toBe(500000);
  });

  it('does not attribute an unpaid order', async () => {
    await admin.from('orders').update({ status: 'awaiting_payment' }).eq('id', orderId);
    const attr = await getCampaignAttribution(campaignId);
    expect(attr.orders).toBe(0);
  });
});
