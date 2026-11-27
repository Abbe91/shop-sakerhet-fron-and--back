'use server';

import { headers } from 'next/headers';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/rateLimit';
import { getSiteUrl } from '@/lib/siteUrl';
import { sendLoggedEmail } from '@/lib/integrations/email/log.server';
import { startDoubleOptIn, resubscribeByToken } from './consent';

/** Re-subscribe from the unsubscribe confirmation page ("prenumerera igen"). */
export async function resubscribeAction(token: string): Promise<{ ok: boolean }> {
  return resubscribeByToken(token);
}

function clientIp(): string {
  const h = headers();
  const fwd = h.get('x-forwarded-for');
  return (fwd ? fwd.split(',')[0] : h.get('x-real-ip'))?.trim() || 'unknown';
}

/**
 * Footer newsletter signup → DOUBLE OPT-IN. Creates a pending contact and e-mails a
 * confirmation link; the subscription only becomes active when that link is clicked.
 */
export async function subscribeNewsletter(emailRaw: unknown): Promise<{ ok: boolean; message?: string; error?: string }> {
  const parsed = z.string().trim().email().max(254).safeParse(emailRaw);
  if (!parsed.success) return { ok: false, error: 'Ange en giltig e-postadress.' };
  if (!(await checkRateLimit(`newsletter:${clientIp()}`, 5, 3600))) return { ok: false, error: 'För många försök. Försök igen senare.' };

  const res = await startDoubleOptIn(parsed.data, '', clientIp());
  if (res === null) return { ok: false, error: 'Kunde inte registrera adressen.' };
  if ('already' in res) return { ok: true, message: 'Du prenumererar redan. Tack!' };

  const url = `${getSiteUrl()}/nyhetsbrev/bekrafta/${res.token}`;
  await sendLoggedEmail({
    to: parsed.data,
    subject: 'Bekräfta din prenumeration – Säkerhetab',
    text: `Hej!\n\nKlicka för att bekräfta att du vill få erbjudanden och nyheter från Säkerhetab via e-post:\n${url}\n\nOm du inte bad om detta kan du ignorera mejlet – ingen prenumeration skapas utan din bekräftelse.\n\nSäkerhetab`,
    templateKey: 'newsletter_confirm',
  });
  return { ok: true, message: 'Nästan klart! Kolla din e-post och bekräfta prenumerationen.' };
}
