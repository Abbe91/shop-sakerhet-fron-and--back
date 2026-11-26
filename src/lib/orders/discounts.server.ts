import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

export interface AppliedDiscount {
  id: string;
  code: string;
  kind: 'percent' | 'fixed';
  value: number; // percent 0-100, or öre for 'fixed'
}

export type DiscountValidation =
  | { ok: true; discount: AppliedDiscount }
  | { ok: false; reason: string };

/**
 * Validate a discount code SERVER-SIDE: must exist, be active, be inside its validity
 * window, match the customer type scope, and have usage left. The client never decides
 * any of this. `valid_until` is treated as inclusive of that whole day.
 */
export async function validateDiscount(codeRaw: string, customerType: 'private' | 'business'): Promise<DiscountValidation> {
  const code = codeRaw.trim();
  if (!code) return { ok: false, reason: 'Ange en rabattkod.' };
  if (!supabaseAdmin) return { ok: false, reason: 'Tjänsten är inte tillgänglig.' };

  const { data } = await supabaseAdmin
    .from('discount_codes')
    .select('id, code, kind, value, customer_scope, valid_from, valid_until, usage_limit, used_count, is_active')
    .ilike('code', code)
    .maybeSingle();
  if (!data) return { ok: false, reason: 'Ogiltig rabattkod.' };

  const d = data as {
    id: string; code: string; kind: 'percent' | 'fixed'; value: number; customer_scope: 'any' | 'private' | 'business';
    valid_from: string | null; valid_until: string | null; usage_limit: number | null; used_count: number; is_active: boolean;
  };

  const now = Date.now();
  if (!d.is_active) return { ok: false, reason: 'Rabattkoden är inte aktiv.' };
  if (d.valid_from && new Date(d.valid_from).getTime() > now) return { ok: false, reason: 'Rabattkoden är inte giltig ännu.' };
  // +1 day so a code "valid until 2026-12-01" works through the end of that day.
  if (d.valid_until && new Date(d.valid_until).getTime() + 86_400_000 <= now) return { ok: false, reason: 'Rabattkoden har gått ut.' };
  if (d.customer_scope !== 'any' && d.customer_scope !== customerType) return { ok: false, reason: 'Rabattkoden gäller inte för din kundtyp.' };
  if (d.usage_limit != null && d.used_count >= d.usage_limit) return { ok: false, reason: 'Rabattkoden är förbrukad.' };

  return { ok: true, discount: { id: d.id, code: d.code, kind: d.kind, value: d.value } };
}

/**
 * The INCL-moms discount amount for an order, applied to the goods subtotal (grilles),
 * not shipping/installation. Clamped so it can never exceed the goods or go negative.
 */
export function computeDiscountInclOre(discount: AppliedDiscount, goodsInclOre: number): number {
  if (goodsInclOre <= 0) return 0;
  const raw = discount.kind === 'percent'
    ? Math.round((goodsInclOre * discount.value) / 100)
    : discount.value;
  return Math.max(0, Math.min(raw, goodsInclOre));
}

/** Best-effort atomic-ish increment of a code's redemption counter. */
export async function incrementDiscountUsage(id: string): Promise<void> {
  if (!supabaseAdmin) return;
  try {
    const { data } = await supabaseAdmin.from('discount_codes').select('used_count').eq('id', id).maybeSingle();
    const used = (data as { used_count: number } | null)?.used_count ?? 0;
    await supabaseAdmin.from('discount_codes').update({ used_count: used + 1 }).eq('id', id);
  } catch {
    /* must not fail the order */
  }
}
