import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';
import { SEED_COEFFICIENTS } from './coefficients';
import { ADD_ON_IDS, type AddOnId, type PriceCoefficients } from './types';

/**
 * Load the current pricing coefficients from Supabase (`thickness_prices`, `extras`,
 * `price_settings`). Falls back to the seed coefficients if the tables are empty or
 * unreachable, so pricing always works end-to-end even before the DB is provisioned.
 *
 * Prices are public, so these tables are anon-readable (RLS allows select); this uses
 * the cookie-scoped server client.
 */
export async function loadCoefficients(): Promise<PriceCoefficients> {
  // Local dev without Supabase env → use seed coefficients. When the env is present,
  // the real DB is the source of truth (values below merge over the seed defaults).
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return SEED_COEFFICIENTS;
  }

  try {
    const supabase = createServerSupabase();

    const [thickness, extras, settings] = await Promise.all([
      supabase.from('thickness_prices').select('thickness_mm, cost_per_m2_ore').eq('is_active', true),
      supabase.from('extras').select('code, cost_ore').eq('is_active', true),
      supabase.from('price_settings').select('tb, vat_rate, round_to_ore').limit(1).maybeSingle(),
    ]);

    // If anything is missing, use the seed defaults for that part.
    const steelCostPerM2Ore = { ...SEED_COEFFICIENTS.steelCostPerM2Ore };
    if (thickness.data?.length) {
      for (const row of thickness.data as { thickness_mm: number; cost_per_m2_ore: number }[]) {
        steelCostPerM2Ore[row.thickness_mm] = row.cost_per_m2_ore;
      }
    }

    const addOnCostOre = { ...SEED_COEFFICIENTS.addOnCostOre };
    if (extras.data?.length) {
      const known = new Set<string>(ADD_ON_IDS);
      for (const row of extras.data as { code: string; cost_ore: number }[]) {
        if (known.has(row.code)) addOnCostOre[row.code as AddOnId] = row.cost_ore;
      }
    }

    const s = settings.data as
      | { tb: number; vat_rate: number; round_to_ore: number }
      | null;

    return {
      steelCostPerM2Ore,
      addOnCostOre,
      tb: s?.tb ?? SEED_COEFFICIENTS.tb,
      vatRate: s?.vat_rate ?? SEED_COEFFICIENTS.vatRate,
      roundToOre: s?.round_to_ore ?? SEED_COEFFICIENTS.roundToOre,
    };
  } catch {
    // DB not provisioned / unreachable — seed defaults keep the shop working.
    return SEED_COEFFICIENTS;
  }
}
