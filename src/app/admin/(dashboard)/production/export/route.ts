import { NextResponse } from 'next/server';
import { getAdminUser } from '@/lib/admin/auth';
import { buildProductionCsv } from '@/lib/admin/production';

export const dynamic = 'force-dynamic';

/** CSV of orders in production (paid + in_production) for Börjessons Plåt. Admin only. */
export async function GET() {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const csv = await buildProductionCsv();
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse('﻿' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="produktion-${date}.csv"`,
    },
  });
}
