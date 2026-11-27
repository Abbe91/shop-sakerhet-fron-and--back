import { NextResponse } from 'next/server';
import { getAdminUser } from '@/lib/admin/auth';
import { buildSubscribersCsv } from '@/lib/admin/subscribers';

export const dynamic = 'force-dynamic';

/** CSV of all marketing contacts. Admin only. */
export async function GET() {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const csv = await buildSubscribersCsv();
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="prenumeranter-${date}.csv"` },
  });
}
