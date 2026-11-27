import 'server-only';

import { getCompanySettings } from './settings';
import { listBillingDocuments } from './billing';
import { oreToKronor } from '@/lib/money';

/**
 * BAS-standard default accounts. These are sensible Swedish defaults for a 25%-VAT web shop;
 * the owner/accountant can remap later (planned Settings field). Documented in docs/TODO.
 */
const ACC = {
  bank: '1930',       // Företagskonto / bank (paid documents)
  receivable: '1510', // Kundfordringar (unpaid invoices)
  sales: '3001',      // Försäljning varor 25% moms
  vat: '2611',        // Utgående moms 25%
};

/** Build a minimal SIE4 (type 4) export of documents for a period, for bokföring import. */
export async function buildSie4(from?: string, to?: string): Promise<string> {
  const company = await getCompanySettings();
  const docs = await listBillingDocuments({ from, to });
  const amt = (ore: number) => oreToKronor(ore).toFixed(2); // SIE uses a dot decimal

  const lines: string[] = [];
  lines.push('#FLAGGA 0');
  lines.push('#PROGRAM "Sakerhetab shop" "1.0"');
  lines.push('#FORMAT PC8');
  lines.push(`#GEN ${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`);
  lines.push('#SIETYP 4');
  lines.push(`#FNAMN "${company.legalName}"`);
  if (company.orgNumber) lines.push(`#ORGNR ${company.orgNumber}`);
  lines.push(`#KONTO ${ACC.bank} "Foretagskonto"`);
  lines.push(`#KONTO ${ACC.receivable} "Kundfordringar"`);
  lines.push(`#KONTO ${ACC.sales} "Forsaljning 25% moms"`);
  lines.push(`#KONTO ${ACC.vat} "Utgaende moms 25%"`);

  for (const d of docs) {
    if (d.status === 'refunded') continue; // skip fully reversed documents
    const date = (d.paidAt ?? d.createdAt).slice(0, 10).replace(/-/g, '');
    const debit = d.status === 'paid' ? ACC.bank : ACC.receivable;
    const net = d.totalOre - d.vatOre;
    lines.push(`#VER "F" "${d.invoiceNumber}" ${date} "Order ${d.orderNumber}"`);
    lines.push('{');
    lines.push(`   #TRANS ${debit} {} ${amt(d.totalOre)}`);
    lines.push(`   #TRANS ${ACC.sales} {} ${amt(-net)}`);
    lines.push(`   #TRANS ${ACC.vat} {} ${amt(-d.vatOre)}`);
    lines.push('}');
  }
  return lines.join('\r\n');
}
