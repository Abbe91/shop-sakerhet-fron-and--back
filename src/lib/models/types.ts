/** A grille model as stored in the `models` table. */
export interface Model {
  code: string;
  name: string;
  slug: string;
  shortDesc: string;
  description: string;
  heroImage: string;
  minWidthMm: number;
  maxWidthMm: number;
  minHeightMm: number;
  maxHeightMm: number;
  openableAllowed: boolean;
  isWelded: boolean;
  requiresQuote: boolean;
  sortOrder: number;
}

/** A thickness option (mm) with its per-m² cost in öre. */
export interface ThicknessOption {
  thicknessMm: number;
  costPerM2Ore: number;
}

/** A priced extra / add-on. */
export interface Extra {
  code: string;
  label: string;
  description: string;
  category: 'surface' | 'hinge' | 'lock' | 'mounting';
  costOre: number;
}

/** Everything the configurator needs, loaded server-side from the live DB. */
export interface ConfiguratorData {
  models: Model[];
  thicknesses: ThicknessOption[];
  extras: Extra[];
  vatRate: number;
  catalog: import('@/lib/configurator/catalog').ConfiguratorCatalog;
}
