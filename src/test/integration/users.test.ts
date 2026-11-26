import { describe, it, expect } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { listAdminUsers } from '@/lib/admin/users';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;

describe.skipIf(!RUN)('admin users — live DB', () => {
  it('lists admins including at least one active owner', async () => {
    const users = await listAdminUsers();
    expect(users.length).toBeGreaterThan(0);
    expect(users.some((u) => u.role === 'owner' && u.isActive)).toBe(true);
    for (const u of users) expect(['owner', 'admin', 'production', 'support']).toContain(u.role);
  });
});
