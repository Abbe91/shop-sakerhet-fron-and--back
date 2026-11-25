import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';
import { DEFAULT_INSTALLATION_AREA, type InstallationArea } from './installation';

export interface InstallationConfig extends InstallationArea {
  /** Installation service price INCL moms, öre. */
  priceOre: number;
}

/** Load the installation area + price from the public `installation` setting (admin-editable). */
export async function getInstallationConfig(): Promise<InstallationConfig> {
  try {
    const supabase = createServerSupabase();
    const { data } = await supabase.from('settings').select('value').eq('key', 'installation').maybeSingle();
    const v = (data as { value: { label?: string; prefixes?: string[]; priceOre?: number } } | null)?.value;
    if (v) {
      return {
        label: v.label ?? DEFAULT_INSTALLATION_AREA.label,
        prefixes: v.prefixes ?? DEFAULT_INSTALLATION_AREA.prefixes,
        priceOre: v.priceOre ?? 0,
      };
    }
  } catch {
    /* fall through to default */
  }
  return { ...DEFAULT_INSTALLATION_AREA, priceOre: 0 };
}
