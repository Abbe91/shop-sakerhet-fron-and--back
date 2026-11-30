import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { sendCampaignNow } from '@/lib/marketing/send';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Dispatch scheduled campaigns whose time has come. Protect with CRON_SECRET and call
 * from an external scheduler (Netlify Scheduled Function / pg_cron+pg_net / cron):
 *   POST /api/cron/campaigns  with header  Authorization: Bearer <CRON_SECRET>
 */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: 'Cron not configured' }, { status: 503 });
  const url = new URL(request.url);
  const provided = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || url.searchParams.get('secret');
  if (provided !== secret) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'unavailable' }, { status: 503 });

  const now = new Date().toISOString();
  const { data } = await supabaseAdmin.from('campaigns').select('id').eq('status', 'scheduled').lte('scheduled_at', now).limit(50);
  const ids = ((data ?? []) as { id: string }[]).map((c) => c.id);
  const results = [];
  for (const id of ids) results.push({ id, ...(await sendCampaignNow(id)) });
  return NextResponse.json({ ran: ids.length, results });
}

export const POST = run;
export const GET = run;
