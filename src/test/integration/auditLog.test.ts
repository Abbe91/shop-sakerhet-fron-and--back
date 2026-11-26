import { describe, it, expect, afterAll } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { listAuditLog } from '@/lib/admin/auditLog';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;
const admin = supabaseAdmin!;
const marker = `test-${Date.now()}`;
let id = '';

describe.skipIf(!RUN)('listAuditLog — live DB', () => {
  afterAll(async () => {
    if (id) await admin.from('audit_log').delete().eq('id', id);
  });

  it('surfaces a logged event with a Swedish label and respects tab filtering', async () => {
    const { data } = await admin.from('audit_log').insert({
      actor: { kind: 'admin', email: 'test@example.com' }, action: 'settings.company', entity: 'settings', entity_id: marker, data: { orgNumber: '556000-0000' },
    }).select('id').single();
    id = (data as { id: string }).id;

    const settings = await listAuditLog({ tab: 'settings', q: marker });
    const mine = settings.rows.find((r) => r.entityId === marker);
    expect(mine).toBeTruthy();
    expect(mine!.actionLabel).toBe('Företagsuppgifter ändrade');
    expect(mine!.actorEmail).toBe('test@example.com');

    // A different tab (entity group) must not include it.
    const users = await listAuditLog({ tab: 'users', q: marker });
    expect(users.rows.find((r) => r.entityId === marker)).toBeFalsy();
  });
});
