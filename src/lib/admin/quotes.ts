import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

export interface QuoteSummary {
  id: string;
  quoteNumber: string;
  kind: string;
  status: string;
  name: string;
  email: string;
  priceInclOre: number | null;
  createdAt: string;
}

export async function listQuotes(opts: { kind?: string; status?: string } = {}): Promise<QuoteSummary[]> {
  if (!supabaseAdmin) return [];
  let query = supabaseAdmin
    .from('quotes')
    .select('id, quote_number, kind, status, name, email, price_incl_moms_ore, created_at')
    .order('created_at', { ascending: false })
    .limit(200);
  if (opts.kind) query = query.eq('kind', opts.kind);
  if (opts.status && opts.status !== 'all') query = query.eq('status', opts.status);
  const { data } = await query;
  return ((data ?? []) as { id: string; quote_number: string; kind: string; status: string; name: string; email: string; price_incl_moms_ore: number | null; created_at: string }[]).map((r) => ({
    id: r.id, quoteNumber: r.quote_number, kind: r.kind, status: r.status, name: r.name, email: r.email, priceInclOre: r.price_incl_moms_ore, createdAt: r.created_at,
  }));
}

export interface QuoteDetail {
  id: string;
  quoteNumber: string;
  kind: string;
  status: string;
  source: string;
  name: string;
  email: string;
  phone: string;
  companyName: string;
  orgNumber: string;
  preferredContactTime: string;
  message: string;
  priceInclOre: number | null;
  priceExOre: number | null;
  confirmToken: string;
  specConfirmedAt: string | null;
  convertedOrderNumber: string | null;
  config: Record<string, unknown> | null;
  modelCode: string | null;
  quantity: number;
  photoUrl: string | null;
}

export async function getQuoteDetail(id: string): Promise<QuoteDetail | null> {
  if (!supabaseAdmin) return null;
  const { data } = await supabaseAdmin
    .from('quotes')
    .select('id, quote_number, kind, status, source, name, email, phone, company_name, org_number, preferred_contact_time, message, price_incl_moms_ore, price_ex_moms_ore, confirm_token, spec_confirmed_at, converted_order_id, photo_url')
    .eq('id', id)
    .maybeSingle();
  if (!data) return null;
  const q = data as Record<string, unknown> & { id: string };

  const { data: item } = await supabaseAdmin.from('quote_items').select('model_code, config, quantity').eq('quote_id', q.id).limit(1).maybeSingle();
  const it = item as { model_code: string | null; config: Record<string, unknown>; quantity: number } | null;

  let convertedOrderNumber: string | null = null;
  if (q.converted_order_id) {
    const { data: o } = await supabaseAdmin.from('orders').select('order_number').eq('id', q.converted_order_id as string).maybeSingle();
    convertedOrderNumber = (o as { order_number: string } | null)?.order_number ?? null;
  }

  // Consultation photos are storage paths in the private bucket → signed URL.
  let photoUrl: string | null = null;
  const photoPath = q.photo_url as string;
  if (photoPath && !photoPath.startsWith('http')) {
    const { data: signed } = await supabaseAdmin.storage.from('consultation-uploads').createSignedUrl(photoPath, 3600);
    photoUrl = signed?.signedUrl ?? null;
  } else if (photoPath) {
    photoUrl = photoPath;
  }

  return {
    id: q.id,
    quoteNumber: q.quote_number as string,
    kind: q.kind as string,
    status: q.status as string,
    source: q.source as string,
    name: q.name as string,
    email: q.email as string,
    phone: q.phone as string,
    companyName: q.company_name as string,
    orgNumber: q.org_number as string,
    preferredContactTime: (q.preferred_contact_time as string) ?? '',
    message: q.message as string,
    priceInclOre: (q.price_incl_moms_ore as number | null) ?? null,
    priceExOre: (q.price_ex_moms_ore as number | null) ?? null,
    confirmToken: q.confirm_token as string,
    specConfirmedAt: (q.spec_confirmed_at as string | null) ?? null,
    convertedOrderNumber,
    config: it?.config ?? null,
    modelCode: it?.model_code ?? null,
    quantity: it?.quantity ?? 1,
    photoUrl,
  };
}
