import { describe, it, expect } from 'vitest';
import { BUILTIN_OCCASIONS, builtinOccasion, easter, nthWeekday, lastWeekday, nextOccurrence, daysUntil } from './occasions';

const iso = (d: Date) => d.toISOString().slice(0, 10);

describe('occasion dates', () => {
  it('computes fixed dates', () => {
    expect(iso(builtinOccasion('jul')!.compute(2026))).toBe('2026-12-24');
    expect(iso(builtinOccasion('alla_hjartans')!.compute(2026))).toBe('2026-02-14');
    expect(iso(builtinOccasion('valborg')!.compute(2026))).toBe('2026-04-30');
  });
  it('computes Easter (known values)', () => {
    expect(iso(easter(2026))).toBe('2026-04-05');
    expect(iso(easter(2027))).toBe('2027-03-28');
  });
  it('computes Black Friday / Cyber Monday 2026', () => {
    expect(iso(builtinOccasion('black_friday')!.compute(2026))).toBe('2026-11-27'); // day after Thanksgiving (Nov 26)
    expect(iso(builtinOccasion('cyber_monday')!.compute(2026))).toBe('2026-11-30');
  });
  it('moving weekday rules land on the right weekday', () => {
    expect(builtinOccasion('mors_dag')!.compute(2026).getUTCDay()).toBe(0);   // Sunday
    expect(builtinOccasion('fars_dag')!.compute(2026).getUTCDay()).toBe(0);   // Sunday
    expect(builtinOccasion('midsommar')!.compute(2026).getUTCDay()).toBe(5);  // Friday
    expect(builtinOccasion('tidsomstallning')!.compute(2026).getUTCDay()).toBe(0); // last Sunday Oct
  });
  it('nth / last weekday helpers', () => {
    expect(nthWeekday(2026, 10, 4, 4).getUTCDay()).toBe(4); // 4th Thursday Nov
    expect(lastWeekday(2026, 9, 0).getUTCMonth()).toBe(9);  // still October
  });
  it('BUILTIN set covers the requested occasions', () => {
    for (const k of ['black_friday', 'cyber_monday', 'jul', 'mellandagsrea', 'nyar', 'alla_hjartans', 'pask', 'valborg', 'mors_dag', 'midsommar', 'semesterstart', 'fars_dag', 'tidsomstallning', 'halloween', 'skolstart']) {
      expect(BUILTIN_OCCASIONS.find((o) => o.key === k)).toBeTruthy();
    }
  });
});

describe('nextOccurrence / daysUntil', () => {
  it('rolls to next year when the date has passed', () => {
    const from = new Date(Date.UTC(2026, 11, 26)); // Dec 26 2026
    const jul = builtinOccasion('jul')!.compute;
    expect(iso(nextOccurrence(jul, from))).toBe('2027-12-24');
  });
  it('counts whole days until', () => {
    const from = new Date(Date.UTC(2026, 10, 1));
    expect(daysUntil(new Date(Date.UTC(2026, 10, 27)), from)).toBe(26);
  });
});
