import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { SEED_COEFFICIENTS } from '@/lib/pricing/coefficients';

export interface PricingSettings {
  tb: number;
  vatRate: number;
  roundToOre: number;
}
export interface ThicknessPrice {
  thicknessMm: number;
  costPerM2Ore: number;
  isDerived: boolean;
  isActive: boolean;
}
export interface ExtraPrice {
  code: string;
  label: string;
  category: string;
  costOre: number;
  isActive: boolean;
  sortOrder: number;
}
export interface PricingData {
  settings: PricingSettings;
  thicknesses: ThicknessPrice[];
  extras: ExtraPrice[];
}

export async function getPricingData(): Promise<PricingData> {
  const fallback: PricingData = {
    settings: { tb: SEED_COEFFICIENTS.tb, vatRate: SEED_COEFFICIENTS.vatRate, roundToOre: SEED_COEFFICIENTS.roundToOre },
    thicknesses: [],
    extras: [],
  };
  if (!supabaseAdmin) return fallback;

  const [s, t, e] = await Promise.all([
    supabaseAdmin.from('price_settings').select('tb, vat_rate, round_to_ore').limit(1).maybeSingle(),
    supabaseAdmin.from('thickness_prices').select('thickness_mm, cost_per_m2_ore, is_derived, is_active').order('thickness_mm'),
    supabaseAdmin.from('extras').select('code, label, category, cost_ore, is_active, sort_order').order('sort_order'),
  ]);

  const set = s.data as { tb: number; vat_rate: number; round_to_ore: number } | null;
  return {
    settings: set
      ? { tb: Number(set.tb), vatRate: Number(set.vat_rate), roundToOre: set.round_to_ore }
      : fallback.settings,
    thicknesses: ((t.data ?? []) as { thickness_mm: number; cost_per_m2_ore: number; is_derived: boolean; is_active: boolean }[]).map((r) => ({
      thicknessMm: r.thickness_mm, costPerM2Ore: r.cost_per_m2_ore, isDerived: r.is_derived, isActive: r.is_active,
    })),
    extras: ((e.data ?? []) as { code: string; label: string; category: string; cost_ore: number; is_active: boolean; sort_order: number }[]).map((r) => ({
      code: r.code, label: r.label, category: r.category, costOre: r.cost_ore, isActive: r.is_active, sortOrder: r.sort_order,
    })),
  };
}

export interface PriceHistoryEntry {
  changedAt: string;
  entity: string;
  entityRef: string;
  oldValue: unknown;
  newValue: unknown;
  note: string;
}

export async function getPriceHistory(limit = 30): Promise<PriceHistoryEntry[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin
    .from('price_history')
    .select('changed_at, entity, entity_ref, old_value, new_value, note')
    .order('changed_at', { ascending: false })
    .limit(limit);
  return ((data ?? []) as { changed_at: string; entity: string; entity_ref: string; old_value: unknown; new_value: unknown; note: string }[]).map((r) => ({
    changedAt: r.changed_at, entity: r.entity, entityRef: r.entity_ref, oldValue: r.old_value, newValue: r.new_value, note: r.note,
  }));
}
