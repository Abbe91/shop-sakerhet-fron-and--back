'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser } from './auth';
import { canManage } from './auth';
import { logAudit } from './audit';
import { diffChanges } from './auditChanges';

type Result = { ok: true; message?: string } | { ok: false; error: string };

/** Interna anteckningar — ägare/admin/support får skriva. */
export async function setCustomerNotes(id: string, notes: string): Promise<Result> {
  const admin = await getAdminUser();
  if (!admin || !supabaseAdmin) return { ok: false, error: 'Behörighet saknas.' };
  if (admin.role === 'production') return { ok: false, error: 'Behörighet saknas.' };
  await supabaseAdmin.from('customers').update({ admin_notes: notes.slice(0, 5000) }).eq('id', id);
  await logAudit(admin, 'customer.set_notes', 'customers', id);
  revalidatePath(`/admin/customers/${id}`);
  return { ok: true };
}

/**
 * B2B invoice terms — only owner/admin (financial). Applies to EVERY customer row that
 * shares this e-mail, so future orders by the same company get the same terms (each checkout
 * inserts a fresh guest row).
 */
export async function setCustomerInvoicing(id: string, invoiceEnabled: boolean, termsDays: number): Promise<Result> {
  const admin = await getAdminUser();
  if (!admin || !supabaseAdmin) return { ok: false, error: 'Behörighet saknas.' };
  if (!canManage(admin.role)) return { ok: false, error: 'Endast ägare/administratör kan ändra fakturavillkor.' };
  const days = Math.max(0, Math.min(365, Math.round(termsDays)));

  const { data } = await supabaseAdmin.from('customers').select('email, invoice_enabled, invoice_terms_days').eq('id', id).maybeSingle();
  const cur = data as { email: string; invoice_enabled: boolean; invoice_terms_days: number } | null;
  if (!cur?.email) return { ok: false, error: 'Kunden hittades inte.' };

  await supabaseAdmin
    .from('customers')
    .update({ invoice_enabled: invoiceEnabled, invoice_terms_days: days })
    .ilike('email', cur.email);
  const changes = diffChanges(
    { enabled: cur.invoice_enabled, days: cur.invoice_terms_days },
    { enabled: invoiceEnabled, days },
    [{ key: 'enabled', label: 'Fakturaköp', unit: 'bool' }, { key: 'days', label: 'Betalningsvillkor (dagar)' }],
  );
  await logAudit(admin, 'customer.set_invoicing', 'customers', id, { changes });
  revalidatePath(`/admin/customers/${id}`);
  return { ok: true, message: invoiceEnabled ? 'Fakturaköp aktiverat.' : 'Fakturaköp avaktiverat.' };
}
