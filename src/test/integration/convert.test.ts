import { describe, it, expect, afterAll } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { convertQuoteToOrder } from '@/lib/consultations/convert';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;
const admin = supabaseAdmin!;
const email = `conv-${Date.now()}@example.com`;

async function makeQuote(over: Record<string, unknown>): Promise<string> {
  const { data } = await admin.from('quotes').insert({
    kind: 'consultation', source: 'configurator', status: 'agreed',
    name: 'Conv Test', email, price_incl_moms_ore: 412_000, price_ex_moms_ore: 329_600, ...over,
  }).select('id').single();
  const id = (data as { id: string }).id;
  await admin.from('quote_items').insert({ quote_id: id, model_code: 'A', config: { widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1, addOns: ['lackering'] }, quantity: 1 });
  return id;
}

describe.skipIf(!RUN)('convertQuoteToOrder — live DB', () => {
  afterAll(async () => {
    await admin.from('orders').delete().ilike('customer_snapshot->>email', email);
    await admin.from('quotes').delete().eq('email', email);
  });

  it('converts a confirmed consultation to an awaiting_payment order', async () => {
    const id = await makeQuote({ spec_confirmed_at: new Date().toISOString() });
    const res = await convertQuoteToOrder(id);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const { data: order } = await admin.from('orders').select('status, total_ore').eq('order_number', res.orderNumber).single();
    expect((order as { status: string }).status).toBe('awaiting_payment');
    expect((order as { total_ore: number }).total_ore).toBe(412_000);

    const { data: quote } = await admin.from('quotes').select('status, converted_order_id').eq('id', id).single();
    expect((quote as { status: string }).status).toBe('converted');
    expect((quote as { converted_order_id: string | null }).converted_order_id).not.toBeNull();
  });

  it('refuses a consultation without a confirmed spec', async () => {
    const id = await makeQuote({ spec_confirmed_at: null });
    const res = await convertQuoteToOrder(id);
    expect(res.ok).toBe(false);
  });

  it('refuses converting the same quote twice', async () => {
    const id = await makeQuote({ spec_confirmed_at: new Date().toISOString() });
    const first = await convertQuoteToOrder(id);
    expect(first.ok).toBe(true);
    const second = await convertQuoteToOrder(id);
    expect(second.ok).toBe(false);
  });
});
