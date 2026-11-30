/** Swedish marketing occasions, with per-year date computation (fixed + moving dates). All
 *  dates are computed in UTC to avoid timezone drift; only the calendar date matters. */

export interface OccasionDef {
  key: string;
  name: string;
  defaultTemplate: string;
  compute: (year: number) => Date;
}

const fixed = (month: number, day: number) => (year: number) => new Date(Date.UTC(year, month, day));

/** The n-th given weekday (0=Sun..6=Sat) of a month (month 0-11). */
export function nthWeekday(year: number, month: number, weekday: number, n: number): Date {
  const firstDow = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const day = 1 + ((weekday - firstDow + 7) % 7) + (n - 1) * 7;
  return new Date(Date.UTC(year, month, day));
}

/** The last given weekday of a month. */
export function lastWeekday(year: number, month: number, weekday: number): Date {
  const last = new Date(Date.UTC(year, month + 1, 0));
  const offset = (last.getUTCDay() - weekday + 7) % 7;
  return new Date(Date.UTC(year, month, last.getUTCDate() - offset));
}

/** The given weekday within a [startDay, endDay] window of a month. */
function weekdayInRange(year: number, month: number, weekday: number, startDay: number, endDay: number): Date {
  for (let d = startDay; d <= endDay; d++) {
    const dt = new Date(Date.UTC(year, month, d));
    if (dt.getUTCDay() === weekday) return dt;
  }
  return new Date(Date.UTC(year, month, startDay));
}

/** Easter Sunday (Anonymous Gregorian algorithm). */
export function easter(year: number): Date {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

const thanksgiving = (year: number) => nthWeekday(year, 10, 4, 4); // 4th Thursday of November

export const BUILTIN_OCCASIONS: OccasionDef[] = [
  { key: 'alla_hjartans', name: 'Alla hjärtans dag', defaultTemplate: 'nyhet', compute: fixed(1, 14) },
  { key: 'pask', name: 'Påsk', defaultTemplate: 'nyhet', compute: easter },
  { key: 'valborg', name: 'Valborg', defaultTemplate: 'nyhet', compute: fixed(3, 30) },
  { key: 'mors_dag', name: 'Mors dag', defaultTemplate: 'nyhet', compute: (y) => lastWeekday(y, 4, 0) },
  { key: 'semesterstart', name: 'Semesterstart (inbrottsrisk)', defaultTemplate: 'semester', compute: fixed(5, 20) },
  { key: 'midsommar', name: 'Midsommar', defaultTemplate: 'semester', compute: (y) => weekdayInRange(y, 5, 5, 19, 25) },
  { key: 'skolstart', name: 'Skolstart', defaultTemplate: 'morkerinbrott', compute: fixed(7, 19) },
  { key: 'tidsomstallning', name: 'Mörkerinbrott (tidsomställning)', defaultTemplate: 'morkerinbrott', compute: (y) => lastWeekday(y, 9, 0) },
  { key: 'halloween', name: 'Halloween', defaultTemplate: 'morkerinbrott', compute: fixed(9, 31) },
  { key: 'fars_dag', name: 'Fars dag', defaultTemplate: 'nyhet', compute: (y) => nthWeekday(y, 10, 0, 2) },
  { key: 'black_friday', name: 'Black Friday', defaultTemplate: 'black_friday', compute: (y) => new Date(thanksgiving(y).getTime() + 86_400_000) },
  { key: 'cyber_monday', name: 'Cyber Monday', defaultTemplate: 'black_friday', compute: (y) => new Date(thanksgiving(y).getTime() + 4 * 86_400_000) },
  { key: 'jul', name: 'Jul', defaultTemplate: 'jul', compute: fixed(11, 24) },
  { key: 'mellandagsrea', name: 'Mellandagsrea', defaultTemplate: 'jul', compute: fixed(11, 26) },
  { key: 'nyar', name: 'Nyår', defaultTemplate: 'jul', compute: fixed(11, 31) },
];

export function builtinOccasion(key: string): OccasionDef | undefined {
  return BUILTIN_OCCASIONS.find((o) => o.key === key);
}

/** Next occurrence (this year or next) of a yearly date on/after `from` (date-only). */
export function nextOccurrence(compute: (y: number) => Date, from: Date): Date {
  const start = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  let d = compute(from.getUTCFullYear());
  if (d.getTime() < start) d = compute(from.getUTCFullYear() + 1);
  return d;
}

/** Whole days from `from` (date-only) until `date`. */
export function daysUntil(date: Date, from: Date): number {
  const a = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const b = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  return Math.round((a - b) / 86_400_000);
}
