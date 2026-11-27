import { NextResponse } from 'next/server';
import { getAdminUser } from '@/lib/admin/auth';
import { buildSie4 } from '@/lib/admin/sie4';

export const dynamic = 'force-dynamic';

/** SIE4 (bokföring) export of billing documents for an optional period (?from&to). Admin only. */
export async function GET(request: Request) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(request.url);
  const from = url.searchParams.get('from') ?? undefined;
  const to = url.searchParams.get('to') ?? undefined;
  const sie = await buildSie4(from, to);
  const period = from || to ? `${from ?? ''}_${to ?? ''}` : new Date().toISOString().slice(0, 10);
  return new NextResponse(sie, {
    headers: { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="bokforing-${period}.se"` },
  });
}
