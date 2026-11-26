import { describe, it, expect, afterAll } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getInvoiceEligibility } from '@/lib/orders/invoiceEligibility';

const RUN = process.env.RUN_DB_TESTS === '1' && !!supabaseAdmin;
const admin = supabaseAdmin!;
const stamp = Date.now();
const enabledEmail = `inv-ok-${stamp}@example.com`;
const disabledEmail = `inv-no-${stamp}@example.com`;

describe.skipIf(!RUN)('getInvoiceEligibility — live DB', () => {
  afterAll(async () => {
    await admin.from('customers').delete().in('email', [enabledEmail, disabledEmail]);
  });

  it('is eligible for an approved business customer and returns its terms', async () => {
    await admin.from('customers').insert({ type: 'business', full_name: 'Approved AB', email: enabledEmail, company_name: 'Approved AB', invoice_enabled: true, invoice_terms_days: 45 });
    const r = await getInvoiceEligibility(enabledEmail.toUpperCase()); // case-insensitive
    expect(r.eligible).toBe(true);
    expect(r.termsDays).toBe(45);
  });

  it('is not eligible for a business customer without the flag', async () => {
    await admin.from('customers').insert({ type: 'business', full_name: 'Plain AB', email: disabledEmail, company_name: 'Plain AB', invoice_enabled: false });
    const r = await getInvoiceEligibility(disabledEmail);
    expect(r.eligible).toBe(false);
  });

  it('is not eligible for an unknown e-mail', async () => {
    const r = await getInvoiceEligibility(`nobody-${stamp}@example.com`);
    expect(r.eligible).toBe(false);
  });

  it('is not eligible for an empty e-mail', async () => {
    const r = await getInvoiceEligibility('');
    expect(r.eligible).toBe(false);
  });
});
