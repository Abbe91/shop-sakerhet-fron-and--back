import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';
import { SEED_COEFFICIENTS } from '@/lib/pricing/coefficients';
import { getCatalog } from '@/lib/configurator/catalog.server';
import type { ConfiguratorData, Extra, Model, ThicknessOption } from './types';

// Raw row shapes (snake_case, as stored).
interface ModelRow {
  code: string;
  name: string;
  slug: string;
  short_desc: string;
  description: string;
  hero_image: string;
  min_width_mm: number;
  max_width_mm: number;
  min_height_mm: number;
  max_height_mm: number;
  openable_allowed: boolean;
  is_welded: boolean;
  requires_quote: boolean;
  sort_order: number;
}

function toModel(r: ModelRow): Model {
  return {
    code: r.code,
    name: r.name,
    slug: r.slug,
    shortDesc: r.short_desc,
    description: r.description,
    heroImage: r.hero_image,
    minWidthMm: r.min_width_mm,
    maxWidthMm: r.max_width_mm,
    minHeightMm: r.min_height_mm,
    maxHeightMm: r.max_height_mm,
    openableAllowed: r.openable_allowed,
    isWelded: r.is_welded,
    requiresQuote: r.requires_quote,
    sortOrder: r.sort_order,
  };
}

const MODEL_COLUMNS =
  'code, name, slug, short_desc, description, hero_image, min_width_mm, max_width_mm, min_height_mm, max_height_mm, openable_allowed, is_welded, requires_quote, sort_order';

/** All active models, ordered for display. */
export async function getModels(): Promise<Model[]> {
  const supabase = createServerSupabase();
  const { data } = await supabase
    .from('models')
    .select(MODEL_COLUMNS)
    .eq('is_active', true)
    .order('sort_order');
  return ((data ?? []) as ModelRow[]).map(toModel);
}

/** One model by slug, or null. */
export async function getModelBySlug(slug: string): Promise<Model | null> {
  const supabase = createServerSupabase();
  const { data } = await supabase
    .from('models')
    .select(MODEL_COLUMNS)
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();
  return data ? toModel(data as ModelRow) : null;
}

/**
 * Everything the configurator needs: configurable (non-quote) models, thickness
 * options and priced extras — all from the live DB, with seed fallbacks so the
 * configurator still renders if a table is empty.
 */
export async function getConfiguratorData(): Promise<ConfiguratorData> {
  const supabase = createServerSupabase();
  const [models, thickness, extras, settings, catalog] = await Promise.all([
    supabase.from('models').select(MODEL_COLUMNS).eq('is_active', true).eq('requires_quote', false).order('sort_order'),
    supabase.from('thickness_prices').select('thickness_mm, cost_per_m2_ore').eq('is_active', true).order('thickness_mm'),
    supabase.from('extras').select('code, label, description, category, cost_ore').eq('is_active', true).order('sort_order'),
    supabase.from('price_settings').select('vat_rate').limit(1).maybeSingle(),
    getCatalog(),
  ]);

  const thicknesses: ThicknessOption[] = (
    (thickness.data as { thickness_mm: number; cost_per_m2_ore: number }[] | null) ?? []
  ).map((t) => ({ thicknessMm: t.thickness_mm, costPerM2Ore: t.cost_per_m2_ore }));

  const extrasList: Extra[] = (
    (extras.data as { code: string; label: string; description: string; category: Extra['category']; cost_ore: number }[] | null) ??
    []
  ).map((e) => ({ code: e.code, label: e.label, description: e.description, category: e.category, costOre: e.cost_ore }));

  const vat = (settings.data as { vat_rate: number } | null)?.vat_rate;

  return {
    models: ((models.data ?? []) as ModelRow[]).map(toModel),
    thicknesses: thicknesses.length
      ? thicknesses
      : Object.entries(SEED_COEFFICIENTS.steelCostPerM2Ore).map(([mm, ore]) => ({
          thicknessMm: Number(mm),
          costPerM2Ore: ore,
        })),
    extras: extrasList,
    vatRate: vat != null ? Number(vat) : SEED_COEFFICIENTS.vatRate,
    catalog,
  };
}
