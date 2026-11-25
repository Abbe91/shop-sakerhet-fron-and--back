// Vitest setup: provide a WebSocket (supabase-js realtime needs it on Node < 22) and
// load .env.local into process.env so server modules (e.g. supabaseAdmin) can configure
// themselves. Runs before any test module imports. Only matters for gated integration
// tests; unit tests are unaffected.
import WebSocket from 'ws';
import { readFileSync } from 'node:fs';

(globalThis as { WebSocket?: unknown }).WebSocket ??= WebSocket;

try {
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trim().startsWith('#')) process.env[m[1]] ??= m[2];
  }
} catch {
  /* no .env.local */
}
