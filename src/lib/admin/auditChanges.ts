import { formatKronor } from '@/lib/money';

export type ChangeUnit = 'kr' | 'pct' | 'bool' | 'text';

export interface Change {
  label: string;
  before: unknown;
  after: unknown;
  unit?: ChangeUnit;
  /** Appended after the formatted value, e.g. "/m²". */
  suffix?: string;
}

/** Format a single audited value for display. `kr`/`pct` expect öre / a 0–1 fraction. */
export function formatChangeValue(v: unknown, unit: ChangeUnit = 'text', suffix = ''): string {
  if (v === null || v === undefined || v === '') return '—';
  let s: string;
  switch (unit) {
    case 'kr': s = formatKronor(Number(v)); break;
    case 'pct': s = `${Math.round(Number(v) * 100)} %`; break;
    case 'bool': s = v ? 'Ja' : 'Nej'; break;
    default: s = Array.isArray(v) ? v.join(', ') : String(v);
  }
  return suffix ? `${s}${suffix}` : s;
}

interface FieldSpec { key: string; label: string; unit?: ChangeUnit; suffix?: string }

/** Diff two records over labeled fields, returning only the fields that changed. */
export function diffChanges(before: Record<string, unknown> | null | undefined, after: Record<string, unknown>, fields: FieldSpec[]): Change[] {
  const out: Change[] = [];
  for (const f of fields) {
    const b = before?.[f.key];
    const a = after[f.key];
    if (JSON.stringify(b ?? null) !== JSON.stringify(a ?? null)) {
      out.push({ label: f.label, before: b, after: a, unit: f.unit, suffix: f.suffix });
    }
  }
  return out;
}

/** Narrow unknown audit data to a Change[] if it carries one. */
export function changesFrom(data: Record<string, unknown> | null): Change[] | null {
  const c = data?.changes;
  return Array.isArray(c) && c.length > 0 ? (c as Change[]) : null;
}
