import type { AddOnId } from '@/lib/pricing/types';

export type HingeSide = 'top' | 'bottom' | 'left' | 'right';
export type LockType = 'cylinder' | 'padlock';

/** A configured grille in the cart. Carries the price snapshot (server-computed, öre). */
export interface CartItem {
  id: string;
  modelCode: string;
  modelName: string;
  widthMm: number;
  heightMm: number;
  thicknessMm: number;
  openable: boolean;
  hingeSide: HingeSide | null;
  lockType: LockType | null;
  /** The priced add-ons resolved from the selected options/surface. */
  addOns: AddOnId[];
  quantity: number;
  /** Price snapshot per unit, öre (from the server). */
  unitInclMomsOre: number;
  unitExMomsOre: number;
  vatRate: number;
}

export interface CartTotals {
  count: number;
  inclMomsOre: number;
  exMomsOre: number;
  vatOre: number;
}

export type CartAction =
  | { type: 'add'; item: CartItem }
  | { type: 'remove'; id: string }
  | { type: 'setQuantity'; id: string; quantity: number }
  | { type: 'clear' }
  | { type: 'replace'; items: CartItem[] };
