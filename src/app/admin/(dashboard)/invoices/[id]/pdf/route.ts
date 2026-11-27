import { NextResponse } from 'next/server';
import { getAdminUser } from '@/lib/admin/auth';
import { getInvoiceForPdf } from '@/lib/admin/invoices';
import { generateInvoicePdf } from '@/lib/pdf/invoice';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { company } from '@/lib/config/company';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const inv = await getInvoiceForPdf(params.id);
  if (!inv) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Seller info from Settings (editable), falling back to config.
  const { data: s } = supabaseAdmin
    ? await supabaseAdmin.from('settings').select('value').eq('key', 'company').maybeSingle()
    : { data: null };
  const v = (s as { value: { legalName?: string; orgNumber?: string; vatRate?: number; bankgiro?: string } } | null)?.value;

  const pdf = await generateInvoicePdf(inv, {
    name: v?.legalName || company.legalName,
    orgNumber: v?.orgNumber || company.orgNumber,
    vatRate: v?.vatRate ?? company.vatRate,
    bankgiro: v?.bankgiro || company.bankgiro,
  });

  const prefix = inv.kind === 'receipt' ? 'kvitto' : 'faktura';
  return new NextResponse(Buffer.from(pdf), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${prefix}-${inv.invoiceNumber}.pdf"` },
  });
}
