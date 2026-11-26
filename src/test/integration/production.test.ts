import { describe, it, expect, afterAll } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getProductionBoard, buildProductionCsv } from '@/lib/admin/production';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;
const admin = supabaseAdmin!;
const email = `prod-${Date.now()}@example.com`;
let orderNumber = '';

describe.skipIf(!RUN)('production board & CSV — live DB', () => {
  afterAll(async () => {
    await admin.from('customers').delete().eq('email', email);
  });

  it('places an in_production order on the board with deadline, city and items', async () => {
    const { data: c } = await admin.from('customers').insert({ type: 'private', full_name: 'Prod Test', email }).select('id').single();
    const { data: o } = await admin.from('orders').insert({
      customer_id: (c as { id: string }).id,
      type: 'private',
      status: 'in_production',
      customer_snapshot: { name: 'Prod Test', email },
      delivery_address: { city: 'Göteborg', postcode: '41115' },
      total_ore: 412_000,
      placed_at: new Date().toISOString(),
    }).select('id, order_number').single();
    const order = o as { id: string; order_number: string };
    orderNumber = order.order_number;
    await admin.from('order_items').insert({
      order_id: order.id, model_code: 'A',
      config: { widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, surface: 'svart', openable: false },
      quantity: 1, unit_incl_moms_ore: 412_000, unit_ex_moms_ore: 329_600, line_total_ore: 412_000,
    });

    const board = await getProductionBoard();
    const col = board.columns.find((c2) => c2.status === 'in_production')!;
    const card = col.cards.find((c2) => c2.orderNumber === orderNumber);
    expect(card).toBeTruthy();
    expect(card!.deadline).toBeTruthy();
    expect(card!.city).toBe('Göteborg');
    expect(card!.items[0]).toMatchObject({ modelCode: 'A', widthMm: 1000, thicknessMm: 6, quantity: 1 });
  });

  it('includes the order in the Börjessons CSV', async () => {
    const csv = await buildProductionCsv();
    expect(csv).toContain(orderNumber);
    expect(csv).toContain('"A"');
    expect(csv).toContain('"1000"');
    expect(csv.split('\r\n')[0]).toContain('Deadline');
  });
});
