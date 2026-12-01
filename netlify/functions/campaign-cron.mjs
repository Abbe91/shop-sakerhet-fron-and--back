// Netlify Scheduled Function — fires the campaign dispatcher every 5 minutes.
// It's a thin trigger: it POSTs to the app's own /api/cron/campaigns route (which holds all
// the Supabase/e-mail wiring) with the shared secret. No-op until CRON_SECRET is set.
//
// Requires env vars (Netlify → Site settings → Environment variables):
//   CRON_SECRET  — same value the /api/cron/campaigns route checks
//   (URL is provided automatically by Netlify; SITE_URL is used as a fallback)

export default async () => {
  const secret = process.env.CRON_SECRET;
  const base = process.env.URL || process.env.SITE_URL;
  if (!secret || !base) {
    console.log('campaign-cron: CRON_SECRET or site URL not set — skipping.');
    return new Response('skipped', { status: 200 });
  }
  try {
    const res = await fetch(`${base}/api/cron/campaigns`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}` },
    });
    const body = await res.text();
    console.log(`campaign-cron: ${res.status} ${body.slice(0, 200)}`);
  } catch (e) {
    console.error('campaign-cron: request failed', e);
  }
  return new Response('ok', { status: 200 });
};

export const config = {
  schedule: '*/5 * * * *',
};
