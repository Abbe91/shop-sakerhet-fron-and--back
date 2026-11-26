import { describe, it, expect, afterAll } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { sendLoggedEmail } from '@/lib/integrations/email/log.server';
import { getCustomerTimeline } from '@/lib/admin/crm';
import { listTemplates } from '@/lib/admin/email';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;
const admin = supabaseAdmin!;
const stamp = Date.now();
const email = `crm-${stamp}@example.com`;
let customerId = '';

describe.skipIf(!RUN)('CRM + email log — live DB', () => {
  afterAll(async () => {
    await admin.from('email_messages').delete().eq('to_email', email);
    await admin.from('crm_interactions').delete().eq('email', email);
    await admin.from('orders').delete().ilike('customer_snapshot->>email', email);
    await admin.from('customers').delete().eq('email', email);
  });

  it('sendLoggedEmail records the send in email_messages', async () => {
    const { data } = await admin.from('customers').insert({ type: 'private', full_name: 'CRM Test', email }).select('id').single();
    customerId = (data as { id: string }).id;

    const res = await sendLoggedEmail({ to: email, subject: 'Hej', text: 'Testmeddelande', templateKey: 'order_received', customerId });
    expect(res.ok).toBe(true);

    const { data: log } = await admin.from('email_messages').select('status, template_key').eq('to_email', email);
    expect((log ?? []).length).toBe(1);
    expect((log as { status: string }[])[0].status).toBe('sent');
  });

  it('getCustomerTimeline merges orders, interactions and e-mails newest-first', async () => {
    // An order and a logged interaction for the same e-mail.
    await admin.from('orders').insert({ type: 'private', status: 'placed', customer_snapshot: { email, name: 'CRM Test' }, total_ore: 100000, placed_at: new Date().toISOString() });
    await admin.from('crm_interactions').insert({ customer_id: customerId, email, type: 'call', body: 'Ringde kunden' });

    const tl = await getCustomerTimeline(customerId);
    expect(tl).not.toBeNull();
    const kinds = new Set(tl!.entries.map((e) => e.kind));
    expect(kinds.has('order')).toBe(true);
    expect(kinds.has('interaction')).toBe(true);
    expect(kinds.has('email')).toBe(true);
    for (let i = 1; i < tl!.entries.length; i++) {
      expect(new Date(tl!.entries[i - 1].at).getTime()).toBeGreaterThanOrEqual(new Date(tl!.entries[i].at).getTime());
    }
  });

  it('listTemplates returns the known transactional templates', async () => {
    const t = await listTemplates();
    expect(t.find((x) => x.key === 'order_received')).toBeTruthy();
    expect(t.length).toBeGreaterThanOrEqual(6);
  });
});
