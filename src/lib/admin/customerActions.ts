'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAdminUser } from './auth';
import { canManage } from './auth';
import { logAudit } from './audit';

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

  const { data } = await supabaseAdmin.from('customers').select('email').eq('id', id).maybeSingle();
  const email = (data as { email: string } | null)?.email;
  if (!email) return { ok: false, error: 'Kunden hittades inte.' };

  await supabaseAdmin
    .from('customers')
    .update({ invoice_enabled: invoiceEnabled, invoice_terms_days: days })
    .ilike('email', email);
  await logAudit(admin, 'customer.set_invoicing', 'customers', id, { invoiceEnabled, termsDays: days, email });
  revalidatePath(`/admin/customers/${id}`);
  return { ok: true, message: invoiceEnabled ? 'Fakturaköp aktiverat.' : 'Fakturaköp avaktiverat.' };
}
