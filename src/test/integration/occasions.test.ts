import { describe, it, expect } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { listOccasions, getUpcomingReminders } from '@/lib/admin/occasions';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;

describe.skipIf(!RUN)('occasions — live DB', () => {
  it('lists seeded builtins with computed upcoming dates', async () => {
    const list = await listOccasions();
    expect(list.length).toBeGreaterThanOrEqual(15);
    const bf = list.find((o) => o.key === 'black_friday');
    expect(bf).toBeTruthy();
    expect(bf!.date).toMatch(/^\d{4}-11-2[0-9]$/); // late November
    expect(typeof bf!.daysUntil).toBe('number');
  });

  it('reminders are enabled and within their window', async () => {
    const list = await listOccasions();
    const rem = await getUpcomingReminders();
    expect(Array.isArray(rem)).toBe(true);
    for (const r of rem) {
      const o = list.find((x) => x.key === r.key)!;
      expect(o.enabled).toBe(true);
      expect(r.daysUntil).toBeGreaterThanOrEqual(0);
      expect(r.daysUntil).toBeLessThanOrEqual(o.remindDays);
    }
  });
});
