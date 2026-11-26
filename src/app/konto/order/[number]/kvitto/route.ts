import { NextResponse } from 'next/server';
import { getSessionUser, getMyOrderDetail } from '@/lib/account/queries';
import { generateReceiptPdf } from '@/lib/pdf/receipt';
import { company } from '@/lib/config/company';

export const dynamic = 'force-dynamic';

/** Receipt PDF for one of the logged-in customer's orders (auth + ownership enforced). */
export async function GET(_request: Request, { params }: { params: { number: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const order = await getMyOrderDetail(params.number, user.email);
  if (!order) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const pdf = await generateReceiptPdf({
    orderNumber: order.orderNumber,
    placedAt: order.placedAt,
    sellerName: company.legalName,
    orgNumber: company.orgNumber,
    lines: order.items.map((i) => ({
      label: `Modell ${i.modelCode} · ${String(i.config.widthMm)}×${String(i.config.heightMm)} mm · ${String(i.config.thicknessMm)} mm × ${i.quantity}`,
      lineTotalOre: i.lineTotalOre,
    })),
    subtotalOre: order.subtotalOre,
    shippingOre: order.shippingOre,
    installationOre: order.installationOre,
    discountOre: order.discountOre,
    discountCode: order.discountCode,
    vatOre: order.vatOre,
    totalOre: order.totalOre,
  });

  return new NextResponse(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="kvitto-${order.orderNumber}.pdf"`,
    },
  });
}
