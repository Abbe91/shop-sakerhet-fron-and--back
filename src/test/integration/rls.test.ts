import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import WebSocket from 'ws';

// supabase-js initialises a realtime client that needs a global WebSocket (Node < 22).
(globalThis as { WebSocket?: unknown }).WebSocket ??= WebSocket;

/**
 * RLS integration tests against the LIVE shop Supabase project.
 *
 * Gated behind RUN_DB_TESTS=1 so the normal `npm test` stays offline/pure. Run with:
 *   RUN_DB_TESTS=1 npm test -- rls
 * Requires the schema + seed to be applied first (scripts/apply-db.mjs).
 *
 * Verifies: anon can read the catalog but not orders; customer A cannot read customer
 * B's orders/drawings; a non-admin cannot write prices while an admin can.
 */
function loadLocalEnv(): Record<string, string> {
  const env: Record<string, string> = { ...process.env } as Record<string, string>;
  try {
    for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !line.trim().startsWith('#')) env[m[1]] ??= m[2];
    }
  } catch {
    /* no .env.local */
  }
  return env;
}

const env = loadLocalEnv();
const URL = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY;
const RUN = process.env.RUN_DB_TESTS === '1' && !!URL && !!ANON && !!SERVICE;

describe.skipIf(!RUN)('RLS — live shop DB', () => {
  const ts = Date.now();
  const pw = 'Test1234!pw';
  const emails = {
    a: `rlstest+a-${ts}@example.com`,
    b: `rlstest+b-${ts}@example.com`,
    admin: `rlstest+admin-${ts}@example.com`,
  };

  let admin: SupabaseClient;
  let anon: SupabaseClient;
  let aClient: SupabaseClient;
  let bClient: SupabaseClient;
  let adminClient: SupabaseClient;
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    admin = createClient(URL as string, SERVICE as string, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const mkUser = async (email: string) => {
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password: pw,
        email_confirm: true,
      });
      if (error) throw error;
      return data.user!.id;
    };
    ids.aUser = await mkUser(emails.a);
    ids.bUser = await mkUser(emails.b);
    ids.adminUser = await mkUser(emails.admin);

    await admin.from('admin_users').insert({
      id: ids.adminUser,
      email: emails.admin,
      role: 'admin',
      is_active: true,
    });

    const mkCustomer = async (userId: string, email: string) => {
      const { data, error } = await admin
        .from('customers')
        .insert({ user_id: userId, type: 'private', email })
        .select('id')
        .single();
      if (error) throw error;
      return data!.id as string;
    };
    ids.aCustomer = await mkCustomer(ids.aUser, emails.a);
    ids.bCustomer = await mkCustomer(ids.bUser, emails.b);

    const mkOrder = async (customerId: string) => {
      const { data, error } = await admin
        .from('orders')
        .insert({ customer_id: customerId, type: 'private', status: 'placed' })
        .select('id')
        .single();
      if (error) throw error;
      return data!.id as string;
    };
    ids.aOrder = await mkOrder(ids.aCustomer);
    ids.bOrder = await mkOrder(ids.bCustomer);

    await admin.from('drawings').insert([
      { order_id: ids.aOrder, version: 1, file_path: `${ids.aOrder}/v1.pdf` },
      { order_id: ids.bOrder, version: 1, file_path: `${ids.bOrder}/v1.pdf` },
    ]);

    const signIn = async (email: string) => {
      const c = createClient(URL as string, ANON as string, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error } = await c.auth.signInWithPassword({ email, password: pw });
      if (error) throw error;
      return c;
    };
    anon = createClient(URL as string, ANON as string);
    aClient = await signIn(emails.a);
    bClient = await signIn(emails.b);
    adminClient = await signIn(emails.admin);
  }, 60_000);

  afterAll(async () => {
    if (!admin) return;
    // Orders cascade to items/events/drawings; then customers, admin row, auth users.
    await admin.from('orders').delete().in('id', [ids.aOrder, ids.bOrder].filter(Boolean));
    await admin.from('customers').delete().in('id', [ids.aCustomer, ids.bCustomer].filter(Boolean));
    await admin.from('admin_users').delete().eq('id', ids.adminUser);
    for (const uid of [ids.aUser, ids.bUser, ids.adminUser].filter(Boolean)) {
      await admin.auth.admin.deleteUser(uid);
    }
  }, 60_000);

  it('anon can read the catalog (models)', async () => {
    const { data, error } = await anon.from('models').select('code');
    expect(error).toBeNull();
    expect((data?.length ?? 0)).toBeGreaterThan(0);
  });

  it('anon cannot read orders', async () => {
    const { data } = await anon.from('orders').select('id');
    expect(data?.length ?? 0).toBe(0);
  });

  it('customer A reads own order but not B', async () => {
    const own = await aClient.from('orders').select('id').eq('id', ids.aOrder);
    expect(own.data?.length).toBe(1);
    const other = await aClient.from('orders').select('id').eq('id', ids.bOrder);
    expect(other.data?.length ?? 0).toBe(0);
  });

  it("customer A cannot read customer B's drawings", async () => {
    const { data } = await aClient.from('drawings').select('id').eq('order_id', ids.bOrder);
    expect(data?.length ?? 0).toBe(0);
  });

  it('a non-admin cannot write prices (0 rows affected)', async () => {
    const { data } = await aClient
      .from('thickness_prices')
      .update({ cost_per_m2_ore: 999_999 })
      .eq('thickness_mm', 6)
      .select();
    expect(data?.length ?? 0).toBe(0);
  });

  it('an admin can write prices', async () => {
    const { data, error } = await adminClient
      .from('thickness_prices')
      .update({ cost_per_m2_ore: 114_500 })
      .eq('thickness_mm', 6)
      .select();
    expect(error).toBeNull();
    expect(data?.length).toBe(1);
  });
});
