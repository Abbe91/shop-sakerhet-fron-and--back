import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { builtinOccasion, nextOccurrence, daysUntil } from '@/lib/marketing/occasions';

export interface OccasionRow {
  key: string;
  name: string;
  rule: string;
  templateKey: string;
  remindDays: number;
  enabled: boolean;
  custom: boolean;
  date: string | null;      // next occurrence (YYYY-MM-DD)
  daysUntil: number | null;
}

export async function listOccasions(): Promise<OccasionRow[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin.from('occasions').select('key, name, rule, custom_date, template_key, remind_days, enabled');
  const today = new Date();
  const rows = ((data ?? []) as { key: string; name: string; rule: string; custom_date: string | null; template_key: string; remind_days: number; enabled: boolean }[]).map((o) => {
    let date: Date | null = null;
    if (o.rule === 'custom') { if (o.custom_date) date = new Date(`${o.custom_date}T00:00:00Z`); }
    else { const def = builtinOccasion(o.rule); if (def) date = nextOccurrence(def.compute, today); }
    return {
      key: o.key, name: o.name, rule: o.rule, templateKey: o.template_key, remindDays: o.remind_days, enabled: o.enabled,
      custom: o.rule === 'custom', date: date ? date.toISOString().slice(0, 10) : null, daysUntil: date ? daysUntil(date, today) : null,
    };
  });
  return rows.sort((a, b) => (a.daysUntil ?? 99999) - (b.daysUntil ?? 99999));
}

export interface Reminder { key: string; name: string; date: string; daysUntil: number; templateKey: string }

/** Enabled occasions whose date is within their reminder window (for bell + Översikt). */
export async function getUpcomingReminders(): Promise<Reminder[]> {
  const list = await listOccasions();
  return list
    .filter((o) => o.enabled && o.date && o.daysUntil != null && o.daysUntil >= 0 && o.daysUntil <= o.remindDays)
    .map((o) => ({ key: o.key, name: o.name, date: o.date!, daysUntil: o.daysUntil!, templateKey: o.templateKey }))
    .sort((a, b) => a.daysUntil - b.daysUntil);
}
