import { describe, it, expect } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getCompanySettings, getInstallationSettings } from '@/lib/admin/settings';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;

describe.skipIf(!RUN)('admin settings getters — live DB', () => {
  it('company settings are well-formed and merged over defaults', async () => {
    const c = await getCompanySettings();
    expect(c.legalName.length).toBeGreaterThan(0);
    expect(typeof c.deliveryWeeks).toBe('number');
    expect(c.deliveryWeeks).toBeGreaterThanOrEqual(1);
    expect(typeof c.warrantyYears).toBe('number');
  });

  it('installation settings expose label, prefixes and price', async () => {
    const i = await getInstallationSettings();
    expect(typeof i.label).toBe('string');
    expect(Array.isArray(i.prefixes)).toBe(true);
    expect(typeof i.priceOre).toBe('number');
    expect(i.priceOre).toBeGreaterThanOrEqual(0);
  });
});
