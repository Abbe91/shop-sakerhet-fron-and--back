import { describe, it, expect } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { listWebhookEvents, getIntegrationStatus } from '@/lib/admin/integrations';
import { handleStripeEvent } from '@/lib/integrations/payment/stripeEvents';
import { handleResendEvent } from '@/lib/integrations/email/resendEvents';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;

describe.skipIf(!RUN)('integrations — live DB', () => {
  it('status exposes config flags and webhook counts', async () => {
    const s = await getIntegrationStatus();
    expect(typeof s.stripe.configured).toBe('boolean');
    expect(typeof s.resend.configured).toBe('boolean');
    expect(typeof s.cron.configured).toBe('boolean');
    expect(s.counts.total).toBeGreaterThanOrEqual(0);
  });

  it('lists webhook events as a page', async () => {
    const page = await listWebhookEvents({ page: 1 });
    expect(Array.isArray(page.rows)).toBe(true);
    expect(page.pageSize).toBeGreaterThan(0);
  });

  it('handlers are safe to replay on non-matching payloads (idempotent no-op)', async () => {
    // charge.refunded with no orderId → no order touched, no throw.
    await expect(handleStripeEvent({ type: 'charge.refunded', data: { object: { metadata: {} } } } as never)).resolves.toBeUndefined();
    // delivered event for an unknown message id → no recipient, no throw.
    await expect(handleResendEvent({ type: 'email.delivered', data: { email_id: `none-${Date.now()}` } })).resolves.toBeUndefined();
  });
});
