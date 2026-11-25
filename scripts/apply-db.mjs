#!/usr/bin/env node
/**
 * Apply/verify the shop's Supabase schema WITHOUT the CLI, psql, or docker.
 *
 * Runs SQL against the SHOP project only (derived from NEXT_PUBLIC_SUPABASE_URL).
 * It will refuse to run if that URL points at the main site project.
 *
 * Auth (one of, from .env.local):
 *   SUPABASE_ACCESS_TOKEN=sbp_...   → Supabase Management API (preferred, no deps)
 *   SUPABASE_DB_PASSWORD=...        → direct Postgres via `pg` (needs `npm i -D pg`)
 *
 * Usage:
 *   node scripts/apply-db.mjs migrate   # apply supabase/migrations/*.sql in order
 *   node scripts/apply-db.mjs seed      # apply supabase/seed/seed.sql
 *   node scripts/apply-db.mjs verify    # tables, RLS status, seed counts
 *   node scripts/apply-db.mjs all       # migrate + seed + verify
 */
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

// Guard: the main site project ref must never be targeted by this script.
const MAIN_SITE_REF = 'djzqdyfcqdfkkomhlbxr';

function loadEnv() {
  const env = { ...process.env };
  try {
    const text = readFileSync(join(ROOT, '.env.local'), 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !line.trim().startsWith('#')) env[m[1]] ??= m[2];
    }
  } catch {
    /* no .env.local — rely on process.env */
  }
  return env;
}

function projectRef(url) {
  const m = String(url).match(/^https:\/\/([a-z0-9]+)\.supabase\.co/i);
  return m ? m[1] : null;
}

async function runSqlViaManagementApi(ref, token, sql) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`Management API ${res.status}: ${body}`);
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

async function makeRunner(env) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const ref = projectRef(url);
  if (!ref) throw new Error(`Cannot parse project ref from NEXT_PUBLIC_SUPABASE_URL=${url}`);
  if (ref === MAIN_SITE_REF) throw new Error('Refusing to run: URL points at the MAIN SITE project.');

  if (env.SUPABASE_ACCESS_TOKEN) {
    console.log(`→ Using Management API for project ${ref}`);
    return (sql) => runSqlViaManagementApi(ref, env.SUPABASE_ACCESS_TOKEN, sql);
  }
  if (env.SUPABASE_DB_PASSWORD) {
    let pg;
    try {
      pg = await import('pg');
    } catch {
      throw new Error('SUPABASE_DB_PASSWORD set but `pg` is not installed. Run `npm i -D pg`.');
    }
    const client = new pg.default.Client({
      host: `db.${ref}.supabase.co`,
      port: 5432,
      user: 'postgres',
      password: env.SUPABASE_DB_PASSWORD,
      database: 'postgres',
      ssl: { rejectUnauthorized: false },
    });
    await client.connect();
    console.log(`→ Using direct Postgres for project ${ref}`);
    return async (sql) => (await client.query(sql)).rows;
  }
  throw new Error(
    'No credential. Add SUPABASE_ACCESS_TOKEN (sbp_...) or SUPABASE_DB_PASSWORD to .env.local.',
  );
}

async function migrate(run) {
  const dir = join(ROOT, 'supabase', 'migrations');
  const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    process.stdout.write(`  applying ${f} … `);
    await run(readFileSync(join(dir, f), 'utf8'));
    console.log('ok');
  }
}

async function seed(run) {
  process.stdout.write('  applying seed/seed.sql … ');
  await run(readFileSync(join(ROOT, 'supabase', 'seed', 'seed.sql'), 'utf8'));
  console.log('ok');
}

async function verify(run) {
  const rls = await run(
    `select c.relname as table, c.relrowsecurity as rls
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
      order by c.relname;`,
  );
  const noRls = rls.filter((r) => !r.rls).map((r) => r.table);
  console.log(`\n  tables: ${rls.length}`);
  console.log(`  RLS enabled on all: ${noRls.length === 0 ? 'YES' : 'NO → ' + noRls.join(', ')}`);

  const counts = await run(
    `select
       (select count(*) from public.models) as models,
       (select count(*) from public.thickness_prices) as thicknesses,
       (select count(*) from public.extras) as extras,
       (select count(*) from public.orders) as orders,
       (select count(distinct status) from public.orders) as order_statuses;`,
  );
  console.log('  seed counts:', counts[0]);

  const perStatus = await run(
    `select status, count(*) from public.orders group by status order by status;`,
  );
  console.log('  orders per status:', perStatus.map((r) => `${r.status}:${r.count}`).join(' '));
  return { noRls, counts: counts[0] };
}

const cmd = process.argv[2] ?? 'all';
const env = loadEnv();
const run = await makeRunner(env);

if (cmd === 'file') {
  const path = process.argv[3];
  if (!path) throw new Error('Usage: apply-db.mjs file <path-to.sql>');
  process.stdout.write(`  applying ${path} … `);
  await run(readFileSync(join(ROOT, path), 'utf8'));
  console.log('ok');
  console.log('\nDone.');
  process.exit(0);
}

if (cmd === 'migrate' || cmd === 'all') {
  console.log('Applying migrations…');
  await migrate(run);
}
if (cmd === 'seed' || cmd === 'all') {
  console.log('Applying seed…');
  await seed(run);
}
if (cmd === 'verify' || cmd === 'all') {
  console.log('Verifying…');
  await verify(run);
}
console.log('\nDone.');
process.exit(0);
