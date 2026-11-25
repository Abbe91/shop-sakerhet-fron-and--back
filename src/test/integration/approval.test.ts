import { describe, it, expect, afterAll } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { approveDrawing, requestDrawingChanges } from '@/lib/orders/approval.server';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;
const admin = supabaseAdmin!;
const ts = Date.now();
const email = `approval-${ts}@example.com`;

async function makeOrder(status: string): Promise<string> {
  const { data: c } = await admin.from('customers').insert({ type: 'private', full_name: 'Approve Test', email }).select('id').single();
  const { data: o } = await admin
    .from('orders')
    .insert({
      customer_id: (c as { id: string }).id,
      type: 'private',
      status,
      customer_snapshot: { name: 'Approve Test', email, type: 'private' },
      total_ore: 412_000,
    })
    .select('id')
    .single();
  const orderId = (o as { id: string }).id;
  await admin.from('drawings').insert({ order_id: orderId, version: 1, status: 'sent_for_approval', file_path: '' });
  return orderId;
}

describe.skipIf(!RUN)('drawing approval — live DB', () => {
  afterAll(async () => {
    await admin.from('customers').delete().eq('email', email);
  });

  it('approve: awaiting_customer_approval → approved → awaiting_payment, drawing approved, payment created', async () => {
    const orderId = await makeOrder('awaiting_customer_approval');
    const res = await approveDrawing(orderId, { kind: 'customer', id: 'test' });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.status).toBe('awaiting_payment');

    const { data: order } = await admin.from('orders').select('status').eq('id', orderId).single();
    expect((order as { status: string }).status).toBe('awaiting_payment');

    const { data: drawing } = await admin.from('drawings').select('status, approved_at').eq('order_id', orderId).single();
    expect((drawing as { status: string }).status).toBe('approved');

    const { data: payments } = await admin.from('payments').select('provider, status').eq('order_id', orderId);
    expect((payments ?? []).length).toBe(1);

    const { data: events } = await admin.from('order_events').select('to_status').eq('order_id', orderId);
    const statuses = (events ?? []).map((e) => (e as { to_status: string }).to_status);
    expect(statuses).toContain('approved');
    expect(statuses).toContain('awaiting_payment');
  });

  it('request changes: awaiting_customer_approval → drawing_in_progress, drawing changes_requested', async () => {
    const orderId = await makeOrder('awaiting_customer_approval');
    const res = await requestDrawingChanges(orderId, { kind: 'customer', id: 'test' }, 'Gör hålen mindre');
    expect(res.ok).toBe(true);

    const { data: order } = await admin.from('orders').select('status').eq('id', orderId).single();
    expect((order as { status: string }).status).toBe('drawing_in_progress');

    const { data: drawing } = await admin.from('drawings').select('status, change_comment').eq('order_id', orderId).single();
    expect((drawing as { status: string }).status).toBe('changes_requested');
  });

  it('rejects approval when not awaiting approval', async () => {
    const orderId = await makeOrder('placed');
    const res = await approveDrawing(orderId, { kind: 'customer', id: 'test' });
    expect(res.ok).toBe(false);
  });
});
