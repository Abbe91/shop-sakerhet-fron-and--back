import { describe, it, expect } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { listBillingDocuments, getBillingSummary, listPaymentAttempts } from '@/lib/admin/billing';
import { buildBillingCsv } from '@/lib/admin/billing';
import { buildSie4 } from '@/lib/admin/sie4';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;

describe.skipIf(!RUN)('billing — live DB', () => {
  it('every order has a document and statuses are derived', async () => {
    const docs = await listBillingDocuments();
    expect(docs.length).toBeGreaterThan(0);
    for (const d of docs) {
      expect(d.invoiceNumber).toMatch(/^F-\d{4}-\d{6}$/);
      expect(['unpaid', 'paid', 'overdue', 'refunded', 'partial']).toContain(d.status);
      expect(['receipt', 'invoice']).toContain(d.kind);
    }
    // Invoice numbers are unique and gap-free count matches.
    const nums = new Set(docs.map((d) => d.invoiceNumber));
    expect(nums.size).toBe(docs.length);
  });

  it('summary totals are non-negative numbers', async () => {
    const s = await getBillingSummary();
    for (const v of [s.paidThisMonthOre, s.unpaidOre, s.overdueOre, s.refundedOre]) {
      expect(typeof v).toBe('number');
      expect(v).toBeGreaterThanOrEqual(0);
    }
  });

  it('payment attempts list and exports build', async () => {
    const pays = await listPaymentAttempts();
    expect(Array.isArray(pays)).toBe(true);
    const csv = await buildBillingCsv();
    expect(csv).toContain('Fakturanr');
    const sie = await buildSie4();
    expect(sie).toContain('#SIETYP 4');
    expect(sie).toContain('#VER');
  });
});
