import { describe, it, expect } from 'vitest';
import { estimateWeightGrams } from './weight';

describe('estimateWeightGrams', () => {
  it('a 1 m² × 6 mm grille weighs tens of kg', () => {
    const g = estimateWeightGrams(1000, 1000, 6, 1);
    expect(g).toBeGreaterThan(20_000);
    expect(g).toBeLessThan(45_000);
  });

  it('scales with quantity, area and thickness', () => {
    expect(estimateWeightGrams(1000, 1000, 6, 2)).toBe(estimateWeightGrams(1000, 1000, 6, 1) * 2);
    expect(estimateWeightGrams(2000, 1000, 6, 1)).toBeGreaterThan(estimateWeightGrams(1000, 1000, 6, 1));
    expect(estimateWeightGrams(1000, 1000, 12, 1)).toBeGreaterThan(estimateWeightGrams(1000, 1000, 6, 1));
  });
});
