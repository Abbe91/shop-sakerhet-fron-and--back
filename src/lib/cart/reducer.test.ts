import { describe, it, expect } from 'vitest';
import { cartReducer, cartTotals } from './reducer';
import type { CartItem } from './types';

function item(over: Partial<CartItem> = {}): CartItem {
  return {
    id: 'x',
    modelCode: 'A',
    modelName: 'Modell A',
    widthMm: 1000,
    heightMm: 1000,
    thicknessMm: 6,
    openable: false,
    hingeSide: null,
    openingDirection: null,
    lockType: null,
    mounting: 'wall',
    vinkeljarn: [],
    placement: 'outdoor',
    wallMaterial: 'concrete',
    screwHoleMm: 11,
    surface: 'svart',
    ralCode: null,
    extraRustProtection: false,
    addOns: ['lackering'],
    quantity: 1,
    unitInclMomsOre: 412_000,
    unitExMomsOre: 329_600,
    vatRate: 0.25,
    ...over,
  };
}

describe('cartReducer', () => {
  it('adds, removes, replaces and clears', () => {
    let s = cartReducer([], { type: 'add', item: item({ id: 'a' }) });
    s = cartReducer(s, { type: 'add', item: item({ id: 'b' }) });
    expect(s.map((i) => i.id)).toEqual(['a', 'b']);
    s = cartReducer(s, { type: 'remove', id: 'a' });
    expect(s.map((i) => i.id)).toEqual(['b']);
    s = cartReducer(s, { type: 'replace', items: [item({ id: 'c' })] });
    expect(s.map((i) => i.id)).toEqual(['c']);
    expect(cartReducer(s, { type: 'clear' })).toEqual([]);
  });

  it('setQuantity floors and clamps to >= 1', () => {
    const s = cartReducer([item({ id: 'a' })], { type: 'setQuantity', id: 'a', quantity: 3.9 });
    expect(s[0].quantity).toBe(3);
    const s2 = cartReducer([item({ id: 'a' })], { type: 'setQuantity', id: 'a', quantity: 0 });
    expect(s2[0].quantity).toBe(1);
  });

  it('ignores unknown ids and unknown actions', () => {
    const base = [item({ id: 'a' })];
    expect(cartReducer(base, { type: 'setQuantity', id: 'zzz', quantity: 5 })).toEqual(base);
    // @ts-expect-error unknown action type
    expect(cartReducer(base, { type: 'nope' })).toBe(base);
  });
});

describe('cartTotals', () => {
  it('sums per-line incl/excl/vat and count', () => {
    const t = cartTotals([
      item({ id: 'a', quantity: 2 }),
      item({ id: 'b', quantity: 1, unitInclMomsOre: 500_000, unitExMomsOre: 400_000 }),
    ]);
    expect(t.count).toBe(3);
    expect(t.inclMomsOre).toBe(412_000 * 2 + 500_000);
    expect(t.exMomsOre).toBe(329_600 * 2 + 400_000);
    expect(t.vatOre).toBe(t.inclMomsOre - t.exMomsOre);
  });

  it('empty cart totals are zero', () => {
    expect(cartTotals([])).toEqual({ count: 0, inclMomsOre: 0, exMomsOre: 0, vatOre: 0 });
  });
});
