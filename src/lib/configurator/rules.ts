import type { AddOnId } from '@/lib/pricing/types';
import type {
  ConfiguratorCatalog,
  FunctionId,
  HingeSide,
  LockId,
  MountingId,
  OpeningDirection,
  PlacementId,
  SurfaceId,
} from './catalog';

export type Edge = 'top' | 'right' | 'bottom' | 'left';

/** A full configurator selection (what the customer builds). */
export interface ConfiguratorSelection {
  modelCode: string;
  widthMm: number;
  heightMm: number;
  thicknessMm: number;
  func: FunctionId;
  hingeSide: HingeSide | null;
  openingDirection: OpeningDirection | null;
  lock: LockId;
  mounting: MountingId;
  vinkeljarn: Edge[];
  placement: PlacementId;
  wallMaterial: string;
  screwHoleMm: number;
  surface: SurfaceId;
  ralCode: string | null;
  extraRustProtection: boolean;
  quantity: number;
}

export interface ModelLimits {
  minWidthMm: number;
  maxWidthMm: number;
  minHeightMm: number;
  maxHeightMm: number;
}

/**
 * Resolve a selection to the priced add-on ids (pure). Prices for these live in `extras`
 * and are applied server-side by /api/price — this only decides WHICH add-ons apply.
 * Mirrors the main site: surface powder-coat = lackering; valfri färg = +extraLack;
 * galvaniserat / extra rust protection = galvning; öppningsbart = gangjarn; lock =
 * las/bygelHang (only when öppningsbart); vinkelmontering = vinkelMontering.
 */
export function resolveAddOns(sel: ConfiguratorSelection, catalog: ConfiguratorCatalog): AddOnId[] {
  const out = new Set<AddOnId>();

  const surface = catalog.surfaces.find((s) => s.id === sel.surface);
  for (const a of surface?.addOns ?? []) out.add(a);

  if (sel.extraRustProtection && sel.surface !== 'galvaniserat') {
    out.add(catalog.extraRustProtection.extraCode);
  }

  if (sel.func === 'hinged') {
    out.add('gangjarn');
    if (sel.lock !== 'none') {
      const lock = catalog.locks.find((l) => l.id === sel.lock);
      if (lock?.extraCode) out.add(lock.extraCode);
    }
  }

  if (sel.mounting === 'angled') {
    const m = catalog.mountings.find((x) => x.id === 'angled');
    if (m?.extraCode) out.add(m.extraCode);
  }

  // Stable order matching the pricing module's taxonomy.
  const ORDER: AddOnId[] = ['lackering', 'galvning', 'extraLack', 'gangjarn', 'bygelHang', 'las', 'vinkelMontering'];
  return ORDER.filter((id) => out.has(id));
}

/** Validate a selection against the model limits + option rules. Returns Swedish errors. */
export function validateSelection(
  sel: ConfiguratorSelection,
  model: ModelLimits,
  catalog: ConfiguratorCatalog,
): string[] {
  const e: string[] = [];

  if (!Number.isInteger(sel.widthMm) || sel.widthMm < model.minWidthMm || sel.widthMm > model.maxWidthMm) {
    e.push(`Bredd måste vara ${model.minWidthMm}–${model.maxWidthMm} mm.`);
  }
  if (!Number.isInteger(sel.heightMm) || sel.heightMm < model.minHeightMm || sel.heightMm > model.maxHeightMm) {
    e.push(`Höjd måste vara ${model.minHeightMm}–${model.maxHeightMm} mm.`);
  }
  if (!catalog.thicknesses.some((t) => t.value === sel.thicknessMm)) {
    e.push('Välj en giltig godstjocklek.');
  }

  if (sel.func === 'hinged') {
    if (!sel.hingeSide) e.push('Välj gångjärnssida för öppningsbart galler.');
    if (!sel.openingDirection) e.push('Välj öppningsriktning för öppningsbart galler.');
  } else if (sel.lock !== 'none') {
    e.push('Lås kan endast väljas för öppningsbart galler.');
  }

  if (sel.surface === 'valfri' && !sel.ralCode) {
    e.push('Välj en RAL-färg för valfri färg.');
  }

  if (sel.mounting !== 'angled' && sel.vinkeljarn.length > 0) {
    e.push('Vinkeljärn kan endast väljas vid vinkelmontering.');
  }

  if (!Number.isInteger(sel.quantity) || sel.quantity < 1) {
    e.push('Antal måste vara minst 1.');
  }

  return e;
}

export function isValidSelection(sel: ConfiguratorSelection, model: ModelLimits, catalog: ConfiguratorCatalog): boolean {
  return validateSelection(sel, model, catalog).length === 0;
}
