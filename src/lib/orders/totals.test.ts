import { describe, it, expect } from 'vitest';
import { computeOrderTotals } from './totals';

describe('computeOrderTotals', () => {
  const line = (incl: number, ex: number, qty: number) => ({ unitInclMomsOre: incl, unitExMomsOre: ex, quantity: qty });

  it('sums grilles ex-moms and derives all-in VAT and incl total', () => {
    const t = computeOrderTotals([line(412_000, 329_600, 2)], 0, 0, 0.25);
    expect(t.subtotalOre).toBe(659_200); // 329 600 × 2
    expect(t.vatOre).toBe((412_000 - 329_600) * 2); // 164 800
    expect(t.totalOre).toBe(412_000 * 2); // 824 000
    expect(t.shippingOre).toBe(0);
    expect(t.installationOre).toBe(0);
  });

  it('splits shipping and installation (given incl moms)', () => {
    const t = computeOrderTotals([line(412_000, 329_600, 1)], 49_500, 150_000, 0.25);
    // shipping 495 kr incl → 396 net + 99 vat ; installation 1500 incl → 1200 net + 300 vat
    expect(t.shippingOre).toBe(39_600);
    expect(t.installationOre).toBe(120_000);
    expect(t.totalOre).toBe(412_000 + 49_500 + 150_000);
    // total == subtotal + shipping(ex) + installation(ex) + vat
    expect(t.totalOre).toBe(t.subtotalOre + t.shippingOre + t.installationOre + t.vatOre);
  });

  it('empty order is all zero', () => {
    expect(computeOrderTotals([], 0, 0, 0.25)).toEqual({
      subtotalOre: 0,
      shippingOre: 0,
      installationOre: 0,
      discountOre: 0,
      vatOre: 0,
      totalOre: 0,
    });
  });

  it('applies an incl-moms discount, reducing both net and VAT', () => {
    // 412 000 incl goods, 100 000 incl discount → 80 000 net off, 20 000 VAT off.
    const t = computeOrderTotals([line(412_000, 329_600, 1)], 0, 0, 0.25, 100_000);
    expect(t.discountOre).toBe(80_000);
    expect(t.vatOre).toBe(82_400 - 20_000); // grille VAT 82 400 − discount VAT 20 000
    expect(t.totalOre).toBe(412_000 - 100_000);
    // identity: total == subtotal + shipping + installation − discount + vat
    expect(t.totalOre).toBe(t.subtotalOre + t.shippingOre + t.installationOre - t.discountOre + t.vatOre);
  });
});
