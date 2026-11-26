import { describe, it, expect } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getDashboardData } from '@/lib/admin/dashboard';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;

describe.skipIf(!RUN)('getDashboardData — live DB', () => {
  it('runs against real data and returns a well-formed shape', async () => {
    const d = await getDashboardData();
    expect(typeof d.salesThisMonthOre).toBe('number');
    expect(typeof d.ordersToHandle).toBe('number');
    expect(Array.isArray(d.activity)).toBe(true);
    expect(d.activity.length).toBeLessThanOrEqual(7);
    expect(Array.isArray(d.topModels)).toBe(true);
    expect(d.topModels.length).toBeLessThanOrEqual(5);
    // Shares are clamped percentages.
    for (const p of [d.paidSharePct, d.inTimeSharePct, d.b2bSharePct]) {
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(100);
    }
    // Activity is newest-first.
    for (let i = 1; i < d.activity.length; i++) {
      expect(new Date(d.activity[i - 1].at).getTime()).toBeGreaterThanOrEqual(new Date(d.activity[i].at).getTime());
    }
  });
});
