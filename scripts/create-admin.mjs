#!/usr/bin/env node
/**
 * Create (or update) an admin user for the shop dashboard.
 *   node scripts/create-admin.mjs <email> <password> [role] [full name]
 * role ∈ owner | admin | production | support (default: admin)
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from .env.local.
 */
import { readFileSync } from 'node:fs';
import WebSocket from 'ws';
import { createClient } from '@supabase/supabase-js';

globalThis.WebSocket ??= WebSocket;

const env = { ...process.env };
try {
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trim().startsWith('#')) env[m[1]] ??= m[2];
  }
} catch {}

const [email, password, role = 'admin', ...nameParts] = process.argv.slice(2);
if (!email || !password) {
  console.error('Usage: node scripts/create-admin.mjs <email> <password> [role] [full name]');
  process.exit(1);
}
const fullName = nameParts.join(' ');

const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Create the auth user (or find the existing one).
let userId;
const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
if (error) {
  if (!/already/i.test(error.message)) throw error;
  const { data: list } = await admin.auth.admin.listUsers();
  userId = list.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id;
  if (!userId) throw new Error('User exists but could not be found.');
  await admin.auth.admin.updateUserById(userId, { password });
} else {
  userId = created.user.id;
}

const { error: upErr } = await admin.from('admin_users').upsert({
  id: userId, email, full_name: fullName, role, is_active: true,
});
if (upErr) throw upErr;

console.log(`✓ Admin ready: ${email} (${role})`);
process.exit(0);
