import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

export interface InvoiceEligibility {
  eligible: boolean;
  termsDays: number;
}

/**
 * Whether this e-mail is approved for B2B invoice purchase (admin-set `invoice_enabled`
 * on the customer, keyed by e-mail). Authoritative — the client never decides this.
 */
export async function getInvoiceEligibility(email: string): Promise<InvoiceEligibility> {
  const e = email.trim();
  if (!e || !supabaseAdmin) return { eligible: false, termsDays: 30 };
  const { data } = await supabaseAdmin
    .from('customers')
    .select('invoice_terms_days')
    .ilike('email', e)
    .eq('invoice_enabled', true)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return { eligible: false, termsDays: 30 };
  return { eligible: true, termsDays: (data as { invoice_terms_days: number }).invoice_terms_days ?? 30 };
}
