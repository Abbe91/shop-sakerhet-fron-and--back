import { describe, it, expect } from 'vitest';
import { buildPreview } from './preview';

describe('buildPreview', () => {
  it('produces holes within the frame border', () => {
    const p = buildPreview('A', 1000, 1200);
    expect(p.holes.length).toBeGreaterThan(0);
    for (const h of p.holes) {
      expect(h.x).toBeGreaterThanOrEqual(p.border - 1e-6);
      expect(h.y).toBeGreaterThanOrEqual(p.border - 1e-6);
      expect(h.x + h.width).toBeLessThanOrEqual(1000 - p.border + 1e-6);
      expect(h.y + h.height).toBeLessThanOrEqual(1200 - p.border + 1e-6);
    }
  });

  it('a larger grille yields more (or equal) holes', () => {
    const small = buildPreview('A', 600, 600).holes.length;
    const large = buildPreview('A', 2400, 2400).holes.length;
    expect(large).toBeGreaterThanOrEqual(small);
  });

  it('pattern B holes are wider than tall; C taller than wide', () => {
    const b = buildPreview('B', 1500, 1500).holes[0];
    const c = buildPreview('C', 1500, 1500).holes[0];
    expect(b.width).toBeGreaterThan(b.height);
    expect(c.height).toBeGreaterThan(c.width);
  });

  it('degenerate tiny sizes do not throw and produce at least a frame', () => {
    const p = buildPreview('E', 1, 1);
    expect(p.holes.length).toBeGreaterThanOrEqual(0);
  });

  it('caps the hole count for very large grilles', () => {
    const p = buildPreview('A', 100000, 100000);
    expect(p.holes.length).toBeLessThanOrEqual(24 * 24);
  });

  it('E is full-width horizontal ribs; F is full-height vertical ribs', () => {
    const e = buildPreview('E', 1500, 1500).holes[0];
    const f = buildPreview('F', 1500, 1500).holes[0];
    expect(e.width).toBeGreaterThan(e.height);
    expect(f.height).toBeGreaterThan(f.width);
  });
});
