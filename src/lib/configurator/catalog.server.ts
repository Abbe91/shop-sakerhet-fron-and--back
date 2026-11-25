import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';
import { DEFAULT_CATALOG, type ConfiguratorCatalog } from './catalog';

/**
 * Load the configurator option catalog. Admin-editable via the public `configurator_catalog`
 * setting (published from the Phase 6 admin UI); falls back to the in-code default until then.
 * Prices are NOT here — they live in `extras` / `thickness_prices` and are applied by /api/price.
 */
export async function getCatalog(): Promise<ConfiguratorCatalog> {
  try {
    const supabase = createServerSupabase();
    const { data } = await supabase.from('settings').select('value').eq('key', 'configurator_catalog').maybeSingle();
    const v = (data as { value: unknown } | null)?.value;
    if (v && typeof v === 'object' && Object.keys(v as object).length > 0) {
      return v as ConfiguratorCatalog;
    }
  } catch {
    /* fall back to the default */
  }
  return DEFAULT_CATALOG;
}
