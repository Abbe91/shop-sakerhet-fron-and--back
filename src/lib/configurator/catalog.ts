import type { AddOnId } from '@/lib/pricing/types';

/**
 * Configurator option catalog — the editable source of truth for WHICH options exist and
 * their labels/defaults/rules. Ported 1:1 from the main site's grille-configurator config.
 * Stored in the `configurator_catalog` setting (admin-editable); prices live in `extras`
 * / `thickness_prices` and are applied server-side via /api/price (see lib/configurator/rules).
 */

export type Pattern = 'rutor' | 'liggande-rektanglar' | 'stående-rektanglar' | 'horisontella-ribbor' | 'vertikala-ribbor';
export type FunctionId = 'fixed' | 'hinged';
export type HingeSide = 'left' | 'right' | 'top' | 'bottom';
export type OpeningDirection = 'out' | 'in';
export type LockId = 'none' | 'cylinder' | 'padlock';
export type MountingId = 'wall' | 'window-frame' | 'reveal' | 'angled';
export type PlacementId = 'outdoor' | 'indoor';
export type SurfaceId = 'svart' | 'vit' | 'valfri' | 'galvaniserat';

export interface PresetDef {
  id: string;
  labelSv: string;
  descriptionSv: string;
  pattern: Pattern;
  modelCode: string;
}
export interface Labeled<T extends string> {
  id: T;
  labelSv: string;
}
export interface LockDef extends Labeled<LockId> {
  extraCode?: Extract<AddOnId, 'las' | 'bygelHang'>;
}
export interface MountingDef extends Labeled<MountingId> {
  extraCode?: Extract<AddOnId, 'vinkelMontering'>;
}
export interface WallMaterialDef {
  id: string;
  labelSv: string;
  tipSv: string;
}
export interface SurfaceDef extends Labeled<SurfaceId> {
  ralCode?: string;
  /** Add-ons this surface itself contributes (before extra rust protection). */
  addOns: AddOnId[];
}
export interface RalColor {
  code: string;
  labelSv: string;
  hex: string;
}

export interface ConfiguratorCatalog {
  presets: PresetDef[];
  thicknesses: { value: number; labelSv: string; descSv: string }[];
  functions: Labeled<FunctionId>[];
  hingeSides: Labeled<HingeSide>[];
  openingDirections: Labeled<OpeningDirection>[];
  locks: LockDef[];
  mountings: MountingDef[];
  placements: Labeled<PlacementId>[];
  wallMaterials: WallMaterialDef[];
  screwHoleDiametersMm: number[];
  surfaces: SurfaceDef[];
  ralColors: RalColor[];
  extraRustProtection: { extraCode: Extract<AddOnId, 'galvning'>; labelSv: string };
}

/** Defaults mirror the main site (presets.ts, finishes.ts, hardware.ts, config labels). */
export const DEFAULT_CATALOG: ConfiguratorCatalog = {
  presets: [
    { id: 'rutor-standard', labelSv: 'Rutor – standard', descriptionSv: 'Kvadratiska öppningar ca 150 × 150 mm.', pattern: 'rutor', modelCode: 'A' },
    { id: 'rutor-tat', labelSv: 'Rutor – täta', descriptionSv: 'Täta öppningar ca 80 × 80 mm – maximalt inbrottsskydd.', pattern: 'rutor', modelCode: 'A' },
    { id: 'liggande', labelSv: 'Liggande rektanglar', descriptionSv: 'Breda liggande öppningar.', pattern: 'liggande-rektanglar', modelCode: 'B' },
    { id: 'staende', labelSv: 'Stående rektanglar', descriptionSv: 'Höga smala öppningar.', pattern: 'stående-rektanglar', modelCode: 'C' },
    { id: 'horisontella-ribbor', labelSv: 'Horisontella ribbor', descriptionSv: 'Breda horisontella slitsar.', pattern: 'horisontella-ribbor', modelCode: 'E' },
    { id: 'vertikala-ribbor', labelSv: 'Vertikala ribbor', descriptionSv: 'Höga vertikala slitsar.', pattern: 'vertikala-ribbor', modelCode: 'F' },
    { id: 'anpassad', labelSv: 'Anpassad', descriptionSv: 'Börja från en standardmall och justera fritt.', pattern: 'rutor', modelCode: 'A' },
  ],
  thicknesses: [
    { value: 4, labelSv: '4 mm', descSv: 'Tunnast' },
    { value: 6, labelSv: '6 mm', descSv: 'Lätt' },
    { value: 8, labelSv: '8 mm', descSv: 'Standard' },
    { value: 10, labelSv: '10 mm', descSv: 'Robust' },
    { value: 12, labelSv: '12 mm', descSv: 'Max' },
  ],
  functions: [
    { id: 'fixed', labelSv: 'Fast' },
    { id: 'hinged', labelSv: 'Öppningsbart' },
  ],
  hingeSides: [
    { id: 'left', labelSv: 'Vänster' },
    { id: 'right', labelSv: 'Höger' },
    { id: 'top', labelSv: 'Övre' },
    { id: 'bottom', labelSv: 'Nedre' },
  ],
  openingDirections: [
    { id: 'out', labelSv: 'Utåt' },
    { id: 'in', labelSv: 'Inåt' },
  ],
  locks: [
    { id: 'none', labelSv: 'Inget lås' },
    { id: 'cylinder', labelSv: 'Låscylinder', extraCode: 'las' },
    { id: 'padlock', labelSv: 'Hänglås', extraCode: 'bygelHang' },
  ],
  mountings: [
    { id: 'wall', labelSv: 'Väggmontage' },
    { id: 'window-frame', labelSv: 'Karmmontage' },
    { id: 'reveal', labelSv: 'Smygmontage' },
    { id: 'angled', labelSv: 'Vinkelmontering', extraCode: 'vinkelMontering' },
  ],
  placements: [
    { id: 'outdoor', labelSv: 'Utomhus' },
    { id: 'indoor', labelSv: 'Inomhus' },
  ],
  wallMaterials: [
    { id: 'concrete', labelSv: 'Betong', tipSv: 'Använd betongskruv eller expander.' },
    { id: 'brick', labelSv: 'Tegel', tipSv: 'Fäst i stenen, inte i fogen.' },
    { id: 'wood', labelSv: 'Trä', tipSv: 'Använd träskruv i reglar/virke.' },
    { id: 'metal', labelSv: 'Metall', tipSv: 'Självborrande skruv eller genomgående bult.' },
    { id: 'unknown', labelSv: 'Vet ej', tipSv: 'Vi hjälper dig välja rätt infästning – kontakta oss.' },
  ],
  screwHoleDiametersMm: [9, 11, 13, 14],
  surfaces: [
    { id: 'svart', labelSv: 'Svart (RAL 9005)', ralCode: 'RAL 9005', addOns: ['lackering'] },
    { id: 'vit', labelSv: 'Vit (RAL 9016)', ralCode: 'RAL 9016', addOns: ['lackering'] },
    { id: 'valfri', labelSv: 'Valfri färg', addOns: ['lackering', 'extraLack'] },
    { id: 'galvaniserat', labelSv: 'Galvaniserat', addOns: ['galvning'] },
  ],
  ralColors: [
    { code: 'RAL 7016', labelSv: 'Antracitgrå (RAL 7016)', hex: '#383e42' },
    { code: 'RAL 9006', labelSv: 'Aluminiumgrå (RAL 9006)', hex: '#a5a5a5' },
    { code: 'RAL 7035', labelSv: 'Ljusgrå (RAL 7035)', hex: '#cbd0cc' },
    { code: 'RAL 3009', labelSv: 'Oxidröd (RAL 3009)', hex: '#6e3b2f' },
    { code: 'RAL 6009', labelSv: 'Grangrön (RAL 6009)', hex: '#294a37' },
    { code: 'RAL 8017', labelSv: 'Chokladbrun (RAL 8017)', hex: '#44322d' },
  ],
  extraRustProtection: { extraCode: 'galvning', labelSv: 'Extra rostskydd (varmförzinkning)' },
};
