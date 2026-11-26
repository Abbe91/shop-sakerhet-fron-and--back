import { NextResponse } from 'next/server';
import { getAdminUser } from '@/lib/admin/auth';
import { buildInvoicesCsv } from '@/lib/admin/invoices';

export const dynamic = 'force-dynamic';

/** CSV of all invoices (accounting import). Admin only. SIE4 export is a documented TODO. */
export async function GET() {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const csv = await buildInvoicesCsv();
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse('﻿' + csv, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="fakturor-${date}.csv"` },
  });
}
