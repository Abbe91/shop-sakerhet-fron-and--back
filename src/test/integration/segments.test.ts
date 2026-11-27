import { describe, it, expect, afterAll } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { importContact, getConsentStatus } from '@/lib/marketing/consent';
import { listSegments } from '@/lib/admin/segments';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;
const admin = supabaseAdmin!;
const stamp = Date.now();
const e1 = `seg-a-${stamp}@example.com`;

describe.skipIf(!RUN)('segments + import — live DB', () => {
  afterAll(async () => {
    await admin.from('marketing_consent_events').delete().eq('email', e1);
    await admin.from('marketing_contacts').delete().eq('email', e1);
  });

  it('imports a contact, updates on repeat, and never overrides unsubscribe', async () => {
    expect(await importContact({ email: e1, name: 'Seg A', source: 'import' })).toBe('imported');
    expect(await getConsentStatus(e1)).toBe('subscribed');
    expect(await importContact({ email: e1, source: 'import' })).toBe('updated');

    await admin.from('marketing_contacts').update({ consent_status: 'unsubscribed' }).ilike('email', e1);
    expect(await importContact({ email: e1, source: 'import' })).toBe('skipped');
    expect(await getConsentStatus(e1)).toBe('unsubscribed');
  });

  it('lists the seeded preset segments with counts', async () => {
    const segs = await listSegments();
    const names = segs.map((s) => s.name);
    expect(names).toContain('Göteborgsområdet');
    expect(names).toContain('Aldrig köpt');
    for (const s of segs) {
      expect(s.matched).toBeGreaterThanOrEqual(s.eligible); // eligible is a subset of matched
      expect(s.isPreset === true || s.isPreset === false).toBe(true);
    }
  });
});
