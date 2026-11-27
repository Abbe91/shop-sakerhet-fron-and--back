import { NextResponse } from 'next/server';
import { getAdminUser } from '@/lib/admin/auth';
import { buildBillingCsv } from '@/lib/admin/billing';

export const dynamic = 'force-dynamic';

/** CSV of billing documents for an optional period (?from&to). Admin only. */
export async function GET(request: Request) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(request.url);
  const from = url.searchParams.get('from') ?? undefined;
  const to = url.searchParams.get('to') ?? undefined;
  const csv = await buildBillingCsv(from, to);
  const period = from || to ? `${from ?? ''}_${to ?? ''}` : new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="fakturor-${period}.csv"` },
  });
}
