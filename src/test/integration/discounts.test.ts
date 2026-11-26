import { describe, it, expect, afterAll } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { validateDiscount, computeDiscountInclOre } from '@/lib/orders/discounts.server';
import { computeCheckout } from '@/lib/orders/compute.server';
import type { CheckoutItemInput } from '@/lib/orders/checkoutSchema';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;
const admin = supabaseAdmin!;
const stamp = Date.now();
const codePercent = `TEST10-${stamp}`;
const codeBiz = `TESTBIZ-${stamp}`;
const codeSpent = `TESTSPENT-${stamp}`;

const item: CheckoutItemInput = {
  modelCode: 'A', widthMm: 1000, heightMm: 1000, thicknessMm: 6, quantity: 1,
  openable: false, hingeSide: null, openingDirection: null, lockType: null, mounting: 'wall',
  vinkeljarn: [], placement: 'outdoor', wallMaterial: '', screwHoleMm: 11, surface: 'svart', ralCode: null,
  extraRustProtection: false, addOns: [],
};

describe.skipIf(!RUN)('discount redemption — live DB', () => {
  afterAll(async () => {
    await admin.from('discount_codes').delete().in('code', [codePercent, codeBiz, codeSpent]);
  });

  it('validates an active any-scope percent code', async () => {
    await admin.from('discount_codes').insert({ code: codePercent, kind: 'percent', value: 10, customer_scope: 'any', is_active: true });
    const v = await validateDiscount(codePercent.toLowerCase(), 'private'); // case-insensitive
    expect(v.ok).toBe(true);
  });

  it('computes percent and clamped fixed amounts', () => {
    expect(computeDiscountInclOre({ id: 'x', code: 'c', kind: 'percent', value: 10 }, 100_000)).toBe(10_000);
    expect(computeDiscountInclOre({ id: 'x', code: 'c', kind: 'fixed', value: 5_000 }, 100_000)).toBe(5_000);
    expect(computeDiscountInclOre({ id: 'x', code: 'c', kind: 'fixed', value: 999_999 }, 100_000)).toBe(100_000);
  });

  it('rejects a business-only code for a private customer', async () => {
    await admin.from('discount_codes').insert({ code: codeBiz, kind: 'percent', value: 10, customer_scope: 'business', is_active: true });
    const v = await validateDiscount(codeBiz, 'private');
    expect(v.ok).toBe(false);
  });

  it('rejects a fully-used code', async () => {
    await admin.from('discount_codes').insert({ code: codeSpent, kind: 'percent', value: 10, customer_scope: 'any', is_active: true, usage_limit: 1, used_count: 1 });
    const v = await validateDiscount(codeSpent, 'private');
    expect(v.ok).toBe(false);
  });

  it('rejects an unknown code', async () => {
    const v = await validateDiscount(`NOPE-${stamp}`, 'private');
    expect(v.ok).toBe(false);
  });

  it('applies the discount through computeCheckout, reducing the total by exactly the discount', async () => {
    const plain = await computeCheckout([item], '41115', false, { customerType: 'private' });
    const withCode = await computeCheckout([item], '41115', false, { customerType: 'private', discountCode: codePercent });

    expect(withCode.discountCode).toBe(codePercent);
    expect(withCode.discountInclOre).toBeGreaterThan(0);
    // 10% of the goods (grille) subtotal incl moms.
    const goodsIncl = plain.lines.reduce((s, l) => s + l.lineTotalOre, 0);
    expect(withCode.discountInclOre).toBe(Math.round(goodsIncl * 0.1));
    // Grand total drops by exactly the incl-moms discount.
    expect(plain.totals.totalOre - withCode.totals.totalOre).toBe(withCode.discountInclOre);
  });

  it('exposes a reason and applies nothing for an invalid code', async () => {
    const res = await computeCheckout([item], '41115', false, { customerType: 'private', discountCode: `NOPE-${stamp}` });
    expect(res.discountInclOre).toBe(0);
    expect(res.discountReason).not.toBeNull();
  });
});
