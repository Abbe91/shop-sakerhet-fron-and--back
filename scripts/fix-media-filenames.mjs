#!/usr/bin/env node
/**
 * One-off: repair media filenames that were stored as UTF-8-decoded-as-Latin-1
 * ("SkÃ¤rmbild" → "Skärmbild"). Idempotent — only rewrites rows that change.
 *   node scripts/fix-media-filenames.mjs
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

function repairMojibake(input) {
  if (!input || !/Ã|Â|â€/.test(input)) return input;
  try {
    const repaired = Buffer.from(input, 'latin1').toString('utf8');
    if (repaired && !repaired.includes('�')) return repaired;
  } catch {}
  return input;
}

const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data, error } = await admin.from('media').select('id, filename');
if (error) throw error;

let fixed = 0;
for (const row of data ?? []) {
  const repaired = repairMojibake(row.filename);
  if (repaired !== row.filename) {
    const { error: upErr } = await admin.from('media').update({ filename: repaired }).eq('id', row.id);
    if (upErr) { console.error(`✗ ${row.id}: ${upErr.message}`); continue; }
    console.log(`✓ "${row.filename}" → "${repaired}"`);
    fixed++;
  }
}
console.log(`Done. ${fixed} filename(s) repaired of ${(data ?? []).length}.`);
process.exit(0);
