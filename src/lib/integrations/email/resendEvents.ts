import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

export interface ResendEvent { type: string; data?: { email_id?: string; to?: string[] } }

// Advance-only ranking so a late "delivered" never downgrades "opened"/"clicked".
const RANK: Record<string, number> = { queued: 0, sent: 1, delivered: 2, opened: 3, clicked: 4 };

/**
 * Apply a Resend event: advance the matching campaign recipient's status and suppress the
 * contact on hard bounce/complaint. Idempotent (rank-guarded) — safe for webhook + replay.
 */
export async function handleResendEvent(event: ResendEvent): Promise<void> {
  if (!supabaseAdmin) return;
  const emailId = event.data?.email_id ?? '';
  const to = event.data?.to?.[0] ?? '';

  if (emailId) {
    const { data } = await supabaseAdmin.from('campaign_recipients').select('id, status').eq('message_id', emailId).maybeSingle();
    const r = data as { id: string; status: string } | null;
    if (r) {
      const now = new Date().toISOString();
      const setTo = (status: string, extra: Record<string, unknown> = {}) => supabaseAdmin!.from('campaign_recipients').update({ status, ...extra }).eq('id', r.id);
      switch (event.type) {
        case 'email.delivered': if ((RANK[r.status] ?? 0) < RANK.delivered) await setTo('delivered'); break;
        case 'email.opened': if ((RANK[r.status] ?? 0) < RANK.opened) await setTo('opened', { opened_at: now }); break;
        case 'email.clicked': if ((RANK[r.status] ?? 0) < RANK.clicked) await setTo('clicked', { clicked_at: now }); break;
        case 'email.bounced': await setTo('bounced'); break;
        default: break;
      }
    }
  }

  if (to && (event.type === 'email.bounced' || event.type === 'email.complained')) {
    await supabaseAdmin.from('marketing_contacts').update({ suppressed: true, suppression_reason: event.type.replace('email.', '') }).ilike('email', to);
  }
}
