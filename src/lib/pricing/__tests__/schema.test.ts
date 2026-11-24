import { describe, it, expect } from 'vitest';
import { priceRequestSchema } from '../schema';

const VALID = {
  widthMm: 1000,
  heightMm: 1200,
  thicknessMm: 6,
  quantity: 1,
  addOns: ['lackering', 'las'],
  freightOre: 50_000,
};

describe('priceRequestSchema', () => {
  it('accepts a valid request', () => {
    const parsed = priceRequestSchema.safeParse(VALID);
    expect(parsed.success).toBe(true);
  });

  it('defaults addOns to an empty array when omitted', () => {
    const { freightOre, addOns, ...rest } = VALID;
    void freightOre;
    void addOns;
    const parsed = priceRequestSchema.safeParse(rest);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.addOns).toEqual([]);
  });

  it('allows an omitted freightOre', () => {
    const { freightOre, ...rest } = VALID;
    void freightOre;
    expect(priceRequestSchema.safeParse(rest).success).toBe(true);
  });

  it.each([
    ['width below min', { ...VALID, widthMm: 100 }],
    ['width above max', { ...VALID, widthMm: 9999 }],
    ['non-integer width', { ...VALID, widthMm: 1000.5 }],
    ['height below min', { ...VALID, heightMm: 100 }],
    ['height above max', { ...VALID, heightMm: 9999 }],
    ['invalid thickness 5', { ...VALID, thicknessMm: 5 }],
    ['quantity 0', { ...VALID, quantity: 0 }],
    ['quantity above max', { ...VALID, quantity: 1001 }],
    ['unknown add-on', { ...VALID, addOns: ['lackering', 'nonexistent'] }],
    ['negative freight', { ...VALID, freightOre: -1 }],
    ['non-integer freight', { ...VALID, freightOre: 12.5 }],
    ['missing width', { heightMm: 1200, thicknessMm: 6, quantity: 1, addOns: [] }],
  ] as const)('rejects: %s', (_label, body) => {
    expect(priceRequestSchema.safeParse(body).success).toBe(false);
  });

  it('accepts every valid thickness', () => {
    for (const thicknessMm of [4, 6, 8, 10, 12]) {
      expect(priceRequestSchema.safeParse({ ...VALID, thicknessMm }).success).toBe(true);
    }
  });
});
