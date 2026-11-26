import { describe, it, expect } from 'vitest';
import { formatChangeValue, diffChanges } from './auditChanges';

describe('formatChangeValue', () => {
  const nb = (s: string) => s.replace(/ /g, ' '); // sv-SE uses a non-breaking thousands sep
  it('formats öre as kronor with an optional suffix', () => {
    expect(nb(formatChangeValue(114500, 'kr'))).toBe('1 145 kr');
    expect(nb(formatChangeValue(114500, 'kr', '/m²'))).toBe('1 145 kr/m²');
  });
  it('formats fractions as percent', () => {
    expect(formatChangeValue(0.25, 'pct')).toBe('25 %');
    expect(formatChangeValue(0.5, 'pct')).toBe('50 %');
  });
  it('formats booleans and arrays, and handles empties', () => {
    expect(formatChangeValue(true, 'bool')).toBe('Ja');
    expect(formatChangeValue(false, 'bool')).toBe('Nej');
    expect(formatChangeValue(['40', '41'])).toBe('40, 41');
    expect(formatChangeValue(null, 'kr')).toBe('—');
    expect(formatChangeValue('', 'text')).toBe('—');
  });
});

describe('diffChanges', () => {
  it('returns only the fields that changed, with labels and units', () => {
    const changes = diffChanges(
      { cost_ore: 100000, is_active: true },
      { cost_ore: 120000, is_active: true },
      [{ key: 'cost_ore', label: 'Pris', unit: 'kr' }, { key: 'is_active', label: 'Aktiv', unit: 'bool' }],
    );
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ label: 'Pris', before: 100000, after: 120000, unit: 'kr' });
  });

  it('treats null/undefined as equal and handles missing before', () => {
    expect(diffChanges(null, { a: 1 }, [{ key: 'a', label: 'A' }])).toHaveLength(1);
    expect(diffChanges({ a: undefined }, { a: null } as Record<string, unknown>, [{ key: 'a', label: 'A' }])).toHaveLength(0);
  });
});
