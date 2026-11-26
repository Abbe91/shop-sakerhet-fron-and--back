import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

export interface ShippingRule {
  id: string;
  name: string;
  zone: string;
  postcodePrefix: string;
  minWeightG: number;
  maxWeightG: number | null;
  maxLengthMm: number | null;
  priceOre: number;
  sortOrder: number;
  isActive: boolean;
}

export async function listShippingRules(): Promise<ShippingRule[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin
    .from('shipping_rules')
    .select('id, name, zone, postcode_prefix, min_weight_g, max_weight_g, max_length_mm, price_ore, sort_order, is_active')
    .order('sort_order');
  return ((data ?? []) as { id: string; name: string; zone: string; postcode_prefix: string; min_weight_g: number; max_weight_g: number | null; max_length_mm: number | null; price_ore: number; sort_order: number; is_active: boolean }[]).map((r) => ({
    id: r.id, name: r.name, zone: r.zone, postcodePrefix: r.postcode_prefix, minWeightG: r.min_weight_g,
    maxWeightG: r.max_weight_g, maxLengthMm: r.max_length_mm, priceOre: r.price_ore, sortOrder: r.sort_order, isActive: r.is_active,
  }));
}

export interface DiscountCode {
  id: string;
  code: string;
  kind: 'percent' | 'fixed';
  value: number; // percent 0-100, or öre for 'fixed'
  customerScope: 'any' | 'private' | 'business';
  validFrom: string | null;
  validUntil: string | null;
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
}

export async function listDiscountCodes(): Promise<DiscountCode[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin
    .from('discount_codes')
    .select('id, code, kind, value, customer_scope, valid_from, valid_until, usage_limit, used_count, is_active')
    .order('created_at', { ascending: false });
  return ((data ?? []) as { id: string; code: string; kind: 'percent' | 'fixed'; value: number; customer_scope: 'any' | 'private' | 'business'; valid_from: string | null; valid_until: string | null; usage_limit: number | null; used_count: number; is_active: boolean }[]).map((d) => ({
    id: d.id, code: d.code, kind: d.kind, value: d.value, customerScope: d.customer_scope,
    validFrom: d.valid_from, validUntil: d.valid_until, usageLimit: d.usage_limit, usedCount: d.used_count, isActive: d.is_active,
  }));
}
