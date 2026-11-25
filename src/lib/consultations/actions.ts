'use server';

import { headers } from 'next/headers';
import { supabaseAdmin } from '@/lib/supabase/admin';

function clientIp(): string {
  const h = headers();
  const fwd = h.get('x-forwarded-for');
  return (fwd ? fwd.split(',')[0] : h.get('x-real-ip'))?.trim() || 'unknown';
}

/**
 * Customer confirms the final (admin-finalized) spec via the secure token link — the proof
 * of measurement approval we keep before converting a consultation to an order. Sets
 * spec_confirmed_at/ip and advances the consultation to 'agreed'.
 */
export async function confirmConsultationSpec(token: string): Promise<{ ok: boolean; error?: string }> {
  if (!supabaseAdmin) return { ok: false, error: 'Tjänsten är inte tillgänglig.' };

  const { data } = await supabaseAdmin
    .from('quotes')
    .select('id, status, spec_confirmed_at')
    .eq('kind', 'consultation')
    .eq('confirm_token', token)
    .maybeSingle();
  const q = data as { id: string; status: string; spec_confirmed_at: string | null } | null;
  if (!q) return { ok: false, error: 'Länken är ogiltig.' };
  if (q.spec_confirmed_at) return { ok: true }; // already confirmed (idempotent)

  await supabaseAdmin
    .from('quotes')
    .update({ spec_confirmed_at: new Date().toISOString(), spec_confirmed_ip: clientIp(), status: 'agreed' })
    .eq('id', q.id);

  return { ok: true };
}
