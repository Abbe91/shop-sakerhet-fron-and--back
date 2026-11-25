import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import type { Parcel, ShippingAddress, ShippingProvider, ShippingQuote } from './types';

interface RuleRow {
  name: string;
  postcode_prefix: string;
  min_weight_g: number;
  max_weight_g: number | null;
  max_length_mm: number | null;
  price_ore: number;
  sort_order: number;
}

/**
 * table_rate dev adapter — the launch shipping provider. Reads admin-editable rules from
 * `shipping_rules` and picks the lowest-sort matching rule by total weight, postcode
 * prefix and max length. `price_ore` is treated as INCL moms (consumer-facing).
 */
export const tableRateProvider: ShippingProvider = {
  id: 'table_rate',

  async quote(parcel: Parcel, address: ShippingAddress): Promise<ShippingQuote | null> {
    if (!supabaseAdmin) return null;

    const { data } = await supabaseAdmin
      .from('shipping_rules')
      .select('name, postcode_prefix, min_weight_g, max_weight_g, max_length_mm, price_ore, sort_order')
      .eq('is_active', true)
      .order('sort_order');

    const pc = (address.postcode ?? '').replace(/\s+/g, '');
    const rules = (data ?? []) as RuleRow[];

    const match = rules.find(
      (r) =>
        parcel.totalWeightGrams >= r.min_weight_g &&
        (r.max_weight_g == null || parcel.totalWeightGrams <= r.max_weight_g) &&
        (r.postcode_prefix === '' || pc.startsWith(r.postcode_prefix)) &&
        (r.max_length_mm == null || parcel.maxLengthMm <= r.max_length_mm),
    );

    if (!match) return null;
    return { amountInclOre: match.price_ore, method: match.name, provider: this.id };
  },
};
