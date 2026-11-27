import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { oreToKronor } from '@/lib/money';
import { paymentMethodLabel } from '@/lib/billing/paymentMethod';
import type { InvoicePdfData } from '@/lib/admin/invoices';

function kr(ore: number): string {
  return `${new Intl.NumberFormat('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(oreToKronor(ore))} kr`;
}

export async function generateInvoicePdf(
  inv: InvoicePdfData,
  seller: { name: string; orgNumber: string; vatRate: number; bankgiro?: string },
): Promise<Uint8Array> {
  const isReceipt = inv.kind === 'receipt';
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const { height } = page.getSize();
  const left = 50;
  let y = height - 60;
  const text = (s: string, x: number, size = 10, f = font, color = rgb(0.1, 0.1, 0.1)) => page.drawText(s, { x, y, size, font: f, color });

  text(seller.name, left, 18, bold);
  y -= 16;
  if (seller.orgNumber) { text(`Org.nr: ${seller.orgNumber}`, left, 9, font, rgb(0.4, 0.4, 0.4)); }
  // Document meta (right side)
  page.drawText(isReceipt ? 'KVITTO' : 'FAKTURA', { x: 400, y: height - 60, size: 16, font: bold });

  y -= 30;
  text(`${isReceipt ? 'Kvittonummer' : 'Fakturanummer'}: ${inv.invoiceNumber}`, left);
  y -= 14; text(`Order: ${inv.orderNumber}`, left);
  y -= 14; text(`Datum: ${inv.createdAt.slice(0, 10)}`, left);
  if (isReceipt) {
    y -= 14; text(`Betalsätt: ${paymentMethodLabel(inv.paymentMethod)}`, left);
    y -= 14; text('Status: Betald', left);
  } else {
    y -= 14; text(`Förfallodatum: ${inv.dueDate ?? '-'}`, left);
    if (inv.ocr) { y -= 14; text(`OCR: ${inv.ocr}`, left); }
    if (seller.bankgiro) { y -= 14; text(`Bankgiro: ${seller.bankgiro}`, left); }
  }
  y -= 24;

  text('Fakturamottagare:', left, 10, bold);
  y -= 14; text(inv.customer.name ?? '', left);
  if (inv.customer.company_name) { y -= 13; text(`${inv.customer.company_name} ${inv.customer.org_number ?? ''}`, left); }
  if (inv.customer.email) { y -= 13; text(inv.customer.email, left, 9, font, rgb(0.4, 0.4, 0.4)); }
  y -= 26;

  text('Beskrivning', left, 10, bold);
  text('Belopp (inkl. moms)', 380, 10, bold);
  y -= 6;
  page.drawLine({ start: { x: left, y }, end: { x: 545, y }, thickness: 0.5, color: rgb(0.8, 0.8, 0.8) });
  y -= 16;
  for (const l of inv.lines) {
    text(l.label.slice(0, 70), left, 10);
    text(kr(l.lineTotalOre), 380, 10);
    y -= 16;
  }
  y -= 8;
  page.drawLine({ start: { x: left, y }, end: { x: 545, y }, thickness: 0.5, color: rgb(0.8, 0.8, 0.8) });
  y -= 18;

  const totalRow = (label: string, ore: number, b = false) => { text(label, 330, 10, b ? bold : font); text(kr(ore), 460, 10, b ? bold : font); y -= 15; };
  totalRow('Netto (exkl. moms)', inv.exMomsOre);
  totalRow(`Moms (${Math.round(seller.vatRate * 100)} %)`, inv.vatOre);
  totalRow(isReceipt ? 'Betalt' : 'Att betala', inv.totalOre, true);

  y -= 28;
  text(
    isReceipt
      ? 'Tack för ditt köp! Måttbeställda varor omfattas inte av ångerrätten.'
      : 'Betalningsvillkor: 30 dagar netto. Måttbeställda varor omfattas inte av ångerrätten.',
    left, 9, font, rgb(0.4, 0.4, 0.4),
  );
  return doc.save();
}
