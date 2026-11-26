import { describe, it, expect, afterAll } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { tableRateProvider } from '@/lib/integrations/shipping/tableRate';
import { listShippingRules } from '@/lib/admin/shipping';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;
const admin = supabaseAdmin!;
const name = `TEST-RULE-${Date.now()}`;

describe.skipIf(!RUN)('shipping rules — live DB', () => {
  let id: string;

  afterAll(async () => {
    await admin.from('shipping_rules').delete().eq('name', name);
  });

  it('a rule the editor writes is consumed by the table_rate quote', async () => {
    // Narrow postcode prefix so this rule only matches the test parcel, not real data.
    const { data } = await admin.from('shipping_rules').insert({
      name, postcode_prefix: '99999', min_weight_g: 0, max_weight_g: 100000, max_length_mm: 3000,
      price_ore: 24900, sort_order: -1000, is_active: true,
    }).select('id').single();
    id = (data as { id: string }).id;

    const quote = await tableRateProvider.quote(
      { totalWeightGrams: 5000, maxLengthMm: 1200 },
      { postcode: '99999', country: 'SE' },
    );
    expect(quote).not.toBeNull();
    expect(quote!.amountInclOre).toBe(24900);
    expect(quote!.method).toBe(name);

    // And the admin list surfaces it mapped to camelCase.
    const rules = await listShippingRules();
    const mine = rules.find((r) => r.id === id);
    expect(mine?.priceOre).toBe(24900);
    expect(mine?.postcodePrefix).toBe('99999');
  });

  it('an inactive rule is not selected (falls through to another rule or none)', async () => {
    await admin.from('shipping_rules').update({ is_active: false }).eq('id', id);
    const quote = await tableRateProvider.quote(
      { totalWeightGrams: 5000, maxLengthMm: 1200 },
      { postcode: '99999', country: 'SE' },
    );
    // My rule must no longer win — either null, or a different (seed) rule.
    expect(quote?.method).not.toBe(name);
  });
});
