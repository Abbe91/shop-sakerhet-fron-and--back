import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

/**
 * Convert a quote or confirmed consultation into an order (admin action). Consultations
 * require the customer to have confirmed the final spec via the secure link
 * (spec_confirmed_at). The order starts in awaiting_payment (manual payment request /
 * payment link handled by admin). Returns the new order number, or an error.
 */
export async function convertQuoteToOrder(quoteId: string): Promise<{ ok: true; orderNumber: string } | { ok: false; error: string }> {
  if (!supabaseAdmin) return { ok: false, error: 'Tjänsten är inte tillgänglig.' };

  const { data: quote } = await supabaseAdmin
    .from('quotes')
    .select('id, status, kind, name, email, phone, price_incl_moms_ore, price_ex_moms_ore, spec_confirmed_at, converted_order_id')
    .eq('id', quoteId)
    .maybeSingle();
  const q = quote as {
    id: string; status: string; kind: string; name: string; email: string; phone: string;
    price_incl_moms_ore: number | null; price_ex_moms_ore: number | null; spec_confirmed_at: string | null; converted_order_id: string | null;
  } | null;
  if (!q) return { ok: false, error: 'Förfrågan hittades inte.' };
  if (q.converted_order_id) return { ok: false, error: 'Redan konverterad till order.' };
  if (q.kind === 'consultation' && !q.spec_confirmed_at) return { ok: false, error: 'Kunden har inte bekräftat specifikationen.' };
  if (!q.price_incl_moms_ore) return { ok: false, error: 'Sätt ett pris innan du konverterar.' };

  const { data: item } = await supabaseAdmin.from('quote_items').select('model_code, config, quantity').eq('quote_id', q.id).limit(1).maybeSingle();
  const it = item as { model_code: string; config: Record<string, unknown>; quantity: number } | null;
  if (!it) return { ok: false, error: 'Ingen konfiguration hittades.' };

  const inclTotal = q.price_incl_moms_ore ?? 0;
  const exTotal = q.price_ex_moms_ore ?? 0;
  const now = new Date().toISOString();

  const { data: order, error } = await supabaseAdmin
    .from('orders')
    .insert({
      type: 'private',
      status: 'placed',
      customer_snapshot: { name: q.name, email: q.email, phone: q.phone, type: 'private' },
      subtotal_ore: exTotal,
      vat_ore: inclTotal - exTotal,
      total_ore: inclTotal,
      terms_accepted: true,
      angerratt_ack: true,
      spec_confirmed_at: q.spec_confirmed_at,
      placed_at: now,
    })
    .select('id, order_number')
    .single();
  if (error || !order) return { ok: false, error: 'Kunde inte skapa order.' };
  const o = order as { id: string; order_number: string };

  await supabaseAdmin.from('order_items').insert({
    order_id: o.id,
    model_code: it.model_code,
    config: it.config,
    quantity: it.quantity,
    unit_incl_moms_ore: it.quantity > 0 ? Math.round(inclTotal / it.quantity) : inclTotal,
    unit_ex_moms_ore: it.quantity > 0 ? Math.round(exTotal / it.quantity) : exTotal,
    line_total_ore: inclTotal,
  });

  await supabaseAdmin.from('order_events').insert([
    { order_id: o.id, from_status: null, to_status: 'placed', actor: { kind: 'admin' }, note: `Skapad från rådgivning (spec bekräftad)` },
    { order_id: o.id, from_status: 'placed', to_status: 'awaiting_payment', actor: { kind: 'admin' }, note: 'Väntar på betalning (manuell)' },
  ]);
  await supabaseAdmin.from('orders').update({ status: 'awaiting_payment' }).eq('id', o.id);

  await supabaseAdmin.from('quotes').update({ status: 'converted', converted_order_id: o.id }).eq('id', q.id);

  return { ok: true, orderNumber: o.order_number };
}
