import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

/**
 * Simple fixed-window rate limiter backed by the `rate_limits` table (service_role only).
 * Returns true when the request is ALLOWED. Fails open if the DB is unavailable so a
 * transient outage doesn't block all submissions (the window is short anyway).
 *
 * Not perfectly atomic (select-then-upsert), which is acceptable for abuse mitigation on
 * public forms; tighten with a DB function if stricter guarantees are needed.
 */
export async function checkRateLimit(
  bucket: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  if (!supabaseAdmin) return true;
  try {
    const windowMs = windowSeconds * 1000;
    const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs).toISOString();

    const { data: existing } = await supabaseAdmin
      .from('rate_limits')
      .select('count')
      .eq('bucket', bucket)
      .eq('window_start', windowStart)
      .maybeSingle();

    const count = ((existing as { count: number } | null)?.count ?? 0) + 1;

    await supabaseAdmin
      .from('rate_limits')
      .upsert({ bucket, window_start: windowStart, count }, { onConflict: 'bucket,window_start' });

    return count <= limit;
  } catch {
    return true; // fail open
  }
}
