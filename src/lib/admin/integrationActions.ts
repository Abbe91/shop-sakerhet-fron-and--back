'use server';

import { revalidatePath } from 'next/cache';
import type Stripe from 'stripe';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser, canManage } from './auth';
import { logAudit } from './audit';
import { handleStripeEvent } from '@/lib/integrations/payment/stripeEvents';
import { handleResendEvent, type ResendEvent } from '@/lib/integrations/email/resendEvents';

type Result = { ok: true; message?: string } | { ok: false; error: string };

/**
 * Re-process a stored webhook event through the same handler the live webhook uses.
 * Handlers are idempotent, so replay is safe (recovers from a missed/failed event).
 */
export async function replayWebhookEvent(id: string): Promise<Result> {
  const admin = await getAdminUser();
  if (!admin || !supabaseAdmin || !canManage(admin.role)) return { ok: false, error: 'Behörighet saknas.' };

  const { data } = await supabaseAdmin.from('webhook_events').select('provider, payload').eq('id', id).maybeSingle();
  const row = data as { provider: string; payload: unknown } | null;
  if (!row) return { ok: false, error: 'Händelsen hittades inte.' };

  try {
    if (row.provider === 'stripe') await handleStripeEvent(row.payload as Stripe.Event);
    else if (row.provider === 'resend') await handleResendEvent(row.payload as ResendEvent);
    else return { ok: false, error: 'Okänd leverantör.' };

    await supabaseAdmin.from('webhook_events').update({ status: 'processed', processed_at: new Date().toISOString(), error: '' }).eq('id', id);
    await logAudit(admin, 'integration.replay', 'webhook_events', id, { provider: row.provider });
    revalidatePath('/admin/integrations');
    return { ok: true, message: 'Händelsen kördes om.' };
  } catch (e) {
    await supabaseAdmin.from('webhook_events').update({ status: 'failed', error: String(e) }).eq('id', id);
    return { ok: false, error: 'Ombearbetningen misslyckades (se felet i listan).' };
  }
}
