import { describe, it, expect } from 'vitest';
import { resolveAddOns, validateSelection, isValidSelection, type ConfiguratorSelection, type ModelLimits } from './rules';
import { DEFAULT_CATALOG, type SurfaceId } from './catalog';

const MODEL: ModelLimits = { minWidthMm: 200, maxWidthMm: 3000, minHeightMm: 200, maxHeightMm: 2600 };

function sel(over: Partial<ConfiguratorSelection> = {}): ConfiguratorSelection {
  return {
    modelCode: 'A',
    widthMm: 1000,
    heightMm: 1000,
    thicknessMm: 6,
    func: 'fixed',
    hingeSide: null,
    openingDirection: null,
    lock: 'none',
    mounting: 'wall',
    vinkeljarn: [],
    placement: 'outdoor',
    wallMaterial: 'concrete',
    screwHoleMm: 11,
    surface: 'svart',
    ralCode: null,
    extraRustProtection: false,
    quantity: 1,
    ...over,
  };
}

describe('resolveAddOns', () => {
  it('maps surfaces to add-ons', () => {
    expect(resolveAddOns(sel({ surface: 'svart' }), DEFAULT_CATALOG)).toEqual(['lackering']);
    expect(resolveAddOns(sel({ surface: 'vit' }), DEFAULT_CATALOG)).toEqual(['lackering']);
    expect(resolveAddOns(sel({ surface: 'valfri', ralCode: 'RAL 7016' }), DEFAULT_CATALOG)).toEqual(['lackering', 'extraLack']);
    expect(resolveAddOns(sel({ surface: 'galvaniserat' }), DEFAULT_CATALOG)).toEqual(['galvning']);
  });

  it('adds galvning for extra rust protection, but not twice for galvaniserat', () => {
    expect(resolveAddOns(sel({ surface: 'svart', extraRustProtection: true }), DEFAULT_CATALOG)).toEqual(['lackering', 'galvning']);
    expect(resolveAddOns(sel({ surface: 'galvaniserat', extraRustProtection: true }), DEFAULT_CATALOG)).toEqual(['galvning']);
  });

  it('adds gangjarn + lock only when öppningsbart', () => {
    expect(resolveAddOns(sel({ func: 'hinged', hingeSide: 'left', openingDirection: 'out' }), DEFAULT_CATALOG)).toContain('gangjarn');
    expect(resolveAddOns(sel({ func: 'hinged', hingeSide: 'left', openingDirection: 'out', lock: 'cylinder' }), DEFAULT_CATALOG)).toContain('las');
    expect(resolveAddOns(sel({ func: 'hinged', hingeSide: 'left', openingDirection: 'out', lock: 'padlock' }), DEFAULT_CATALOG)).toContain('bygelHang');
    // lock ignored when fixed
    expect(resolveAddOns(sel({ func: 'fixed', lock: 'cylinder' }), DEFAULT_CATALOG)).not.toContain('las');
    expect(resolveAddOns(sel({ func: 'fixed' }), DEFAULT_CATALOG)).not.toContain('gangjarn');
  });

  it('adds vinkelMontering only for angled mounting', () => {
    expect(resolveAddOns(sel({ mounting: 'angled' }), DEFAULT_CATALOG)).toContain('vinkelMontering');
    expect(resolveAddOns(sel({ mounting: 'wall' }), DEFAULT_CATALOG)).not.toContain('vinkelMontering');
  });

  it('ignores an unknown surface (admin-edited catalog)', () => {
    expect(resolveAddOns(sel({ surface: 'nope' as SurfaceId }), DEFAULT_CATALOG)).toEqual([]);
  });

  it('returns add-ons in the pricing taxonomy order', () => {
    const r = resolveAddOns(sel({ surface: 'valfri', ralCode: 'RAL 7016', func: 'hinged', hingeSide: 'left', openingDirection: 'out', lock: 'cylinder', mounting: 'angled' }), DEFAULT_CATALOG);
    expect(r).toEqual(['lackering', 'extraLack', 'gangjarn', 'las', 'vinkelMontering']);
  });
});

describe('validateSelection', () => {
  it('accepts a valid selection', () => {
    expect(validateSelection(sel(), MODEL, DEFAULT_CATALOG)).toEqual([]);
    expect(isValidSelection(sel(), MODEL, DEFAULT_CATALOG)).toBe(true);
  });

  it.each([
    ['width below min', sel({ widthMm: 100 })],
    ['width above max', sel({ widthMm: 5000 })],
    ['non-integer width', sel({ widthMm: 1000.5 })],
    ['height below min', sel({ heightMm: 100 })],
    ['invalid thickness', sel({ thicknessMm: 5 })],
    ['hinged without hinge side', sel({ func: 'hinged', hingeSide: null, openingDirection: 'out' })],
    ['hinged without direction', sel({ func: 'hinged', hingeSide: 'left', openingDirection: null })],
    ['lock on fixed grille', sel({ func: 'fixed', lock: 'cylinder' })],
    ['valfri without ral', sel({ surface: 'valfri', ralCode: null })],
    ['vinkeljarn without angled', sel({ mounting: 'wall', vinkeljarn: ['top'] })],
    ['quantity below 1', sel({ quantity: 0 })],
  ] as const)('rejects: %s', (_label, s) => {
    expect(validateSelection(s, MODEL, DEFAULT_CATALOG).length).toBeGreaterThan(0);
    expect(isValidSelection(s, MODEL, DEFAULT_CATALOG)).toBe(false);
  });

  it('accepts a fully-loaded valid hinged + angled + valfri selection', () => {
    const s = sel({ func: 'hinged', hingeSide: 'right', openingDirection: 'in', lock: 'cylinder', mounting: 'angled', vinkeljarn: ['top', 'bottom'], surface: 'valfri', ralCode: 'RAL 7016', extraRustProtection: true });
    expect(validateSelection(s, MODEL, DEFAULT_CATALOG)).toEqual([]);
  });
});
