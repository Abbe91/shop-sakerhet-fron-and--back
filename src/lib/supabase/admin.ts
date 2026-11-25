import 'server-only';

import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

// Service-role client — BYPASSES RLS. Server-only, never import in client code.
// Use for admin mutations, webhook processing, and seed scripts.
// Returns null when the service-role key is unset so importing modules don't crash
// at load time; callers must guard for null. `cache: 'no-store'` disables Next's default
// fetch cache so admin/commerce reads are always fresh (prices, orders, etc.).
export const supabaseAdmin =
  url && key
    ? createClient(url, key, {
        global: { fetch: (input, init) => fetch(input as string, { ...init, cache: 'no-store' }) },
      })
    : null;
