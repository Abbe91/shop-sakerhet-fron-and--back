import { describe, it, expect } from 'vitest';
import {
  isOre,
  kronorToOre,
  oreToKronor,
  vatFromGross,
  grossFromNet,
  formatOre,
  formatKronor,
} from './money';

describe('kronor ↔ öre', () => {
  it('converts kronor to integer öre (rounding)', () => {
    expect(kronorToOre(1234)).toBe(123_400);
    expect(kronorToOre(1234.5)).toBe(123_450);
    expect(kronorToOre(0.005)).toBe(1); // rounds
  });
  it('converts öre back to kronor', () => {
    expect(oreToKronor(123_450)).toBe(1234.5);
  });
});

describe('isOre', () => {
  it('is true for safe integers', () => {
    expect(isOre(0)).toBe(true);
    expect(isOre(123_400)).toBe(true);
  });
  it('is false for fractional values', () => {
    expect(isOre(12.5)).toBe(false);
  });
  it('is false for unsafe integers', () => {
    expect(isOre(2 ** 53)).toBe(false); // integer but not safe
  });
});

describe('VAT', () => {
  it('splits a gross amount so net + vat === gross', () => {
    const { net, vat } = vatFromGross(1_138_000, 0.25);
    expect(net).toBe(910_400);
    expect(vat).toBe(227_600);
    expect(net + vat).toBe(1_138_000);
  });
  it('computes gross from net', () => {
    expect(grossFromNet(910_400, 0.25)).toBe(1_138_000);
  });
  it('round-trips net → gross → net for a range of values', () => {
    for (const net of [0, 1, 100, 99_999, 910_400]) {
      const gross = grossFromNet(net, 0.25);
      expect(vatFromGross(gross, 0.25).net).toBe(net);
    }
  });
});

describe('formatting', () => {
  it('formats öre as SEK with decimals', () => {
    const s = formatOre(412_050); // 4 120,50 kr
    expect(s).toMatch(/kr/);
    expect(s.replace(/\D/g, '')).toContain('412050');
  });
  it('formats whole kronor', () => {
    const s = formatKronor(412_000); // 4 120 kr
    expect(s).toMatch(/kr/);
    expect(s.replace(/\D/g, '')).toBe('4120');
  });
  it('rounds öre to whole kronor in formatKronor', () => {
    expect(formatKronor(412_050).replace(/\D/g, '')).toBe('4121');
  });
});
