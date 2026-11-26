import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { oreToKronor } from '@/lib/money';

export interface ReceiptData {
  orderNumber: string;
  placedAt: string | null;
  sellerName: string;
  orgNumber: string;
  lines: { label: string; lineTotalOre: number }[];
  subtotalOre: number;
  shippingOre: number;
  installationOre: number;
  discountOre: number;
  discountCode: string;
  vatOre: number;
  totalOre: number;
}

function kr(ore: number): string {
  return `${new Intl.NumberFormat('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(oreToKronor(ore))} kr`;
}

/** Generate a simple A4 receipt PDF. Returns the PDF bytes. */
export async function generateReceiptPdf(data: ReceiptData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]); // A4
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const { height } = page.getSize();
  const left = 50;
  let y = height - 60;

  const text = (s: string, x: number, size = 10, f = font, color = rgb(0.1, 0.1, 0.1)) =>
    page.drawText(s, { x, y, size, font: f, color });

  text(data.sellerName, left, 18, bold);
  y -= 18;
  if (data.orgNumber) { text(`Org.nr: ${data.orgNumber}`, left, 9, font, rgb(0.4, 0.4, 0.4)); y -= 24; } else { y -= 24; }

  text('KVITTO', left, 14, bold);
  y -= 18;
  text(`Ordernummer: ${data.orderNumber}`, left);
  y -= 14;
  text(`Datum: ${data.placedAt ? new Date(data.placedAt).toLocaleDateString('sv-SE') : '-'}`, left);
  y -= 28;

  text('Beskrivning', left, 10, bold);
  text('Belopp (inkl. moms)', 380, 10, bold);
  y -= 6;
  page.drawLine({ start: { x: left, y }, end: { x: 545, y }, thickness: 0.5, color: rgb(0.8, 0.8, 0.8) });
  y -= 16;

  for (const l of data.lines) {
    text(l.label.slice(0, 70), left, 10);
    text(kr(l.lineTotalOre), 380, 10);
    y -= 16;
  }

  y -= 10;
  page.drawLine({ start: { x: left, y }, end: { x: 545, y }, thickness: 0.5, color: rgb(0.8, 0.8, 0.8) });
  y -= 18;

  const totalRow = (label: string, ore: number, b = false) => {
    text(label, 330, 10, b ? bold : font);
    text(kr(ore), 460, 10, b ? bold : font);
    y -= 15;
  };
  totalRow('Delsumma (exkl. moms)', data.subtotalOre);
  if (data.shippingOre > 0) totalRow('Frakt (exkl. moms)', data.shippingOre);
  if (data.installationOre > 0) totalRow('Montering (exkl. moms)', data.installationOre);
  if (data.discountOre > 0) totalRow(`Rabatt${data.discountCode ? ` (${data.discountCode})` : ''} (exkl. moms)`, -data.discountOre);
  totalRow('Moms', data.vatOre);
  totalRow('Totalt (inkl. moms)', data.totalOre, true);

  y -= 30;
  text('Tack för din beställning. Måttbeställda varor omfattas inte av ångerrätten.', left, 9, font, rgb(0.4, 0.4, 0.4));

  return doc.save();
}
