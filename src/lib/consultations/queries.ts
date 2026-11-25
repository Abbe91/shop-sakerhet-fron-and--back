import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

export interface ConsultationView {
  id: string;
  quoteNumber: string;
  name: string;
  status: string;
  priceInclOre: number | null;
  priceExOre: number | null;
  confirmed: boolean;
  config: Record<string, unknown> | null;
}

/** Load a consultation by its secure confirm token (for the customer confirmation page). */
export async function getConsultationByToken(token: string): Promise<ConsultationView | null> {
  if (!supabaseAdmin) return null;
  const { data } = await supabaseAdmin
    .from('quotes')
    .select('id, quote_number, name, status, price_incl_moms_ore, price_ex_moms_ore, spec_confirmed_at')
    .eq('kind', 'consultation')
    .eq('confirm_token', token)
    .maybeSingle();
  if (!data) return null;
  const q = data as {
    id: string; quote_number: string; name: string; status: string;
    price_incl_moms_ore: number | null; price_ex_moms_ore: number | null; spec_confirmed_at: string | null;
  };

  const { data: item } = await supabaseAdmin.from('quote_items').select('config').eq('quote_id', q.id).limit(1).maybeSingle();

  return {
    id: q.id,
    quoteNumber: q.quote_number,
    name: q.name,
    status: q.status,
    priceInclOre: q.price_incl_moms_ore,
    priceExOre: q.price_ex_moms_ore,
    confirmed: q.spec_confirmed_at != null,
    config: (item as { config: Record<string, unknown> } | null)?.config ?? null,
  };
}
