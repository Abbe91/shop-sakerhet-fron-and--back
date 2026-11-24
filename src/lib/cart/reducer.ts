import type { CartAction, CartItem, CartTotals } from './types';

/** Pure cart reducer — no I/O, fully unit-testable. */
export function cartReducer(state: CartItem[], action: CartAction): CartItem[] {
  switch (action.type) {
    case 'add':
      return [...state, action.item];
    case 'remove':
      return state.filter((i) => i.id !== action.id);
    case 'setQuantity':
      return state.map((i) =>
        i.id === action.id ? { ...i, quantity: Math.max(1, Math.floor(action.quantity)) } : i,
      );
    case 'clear':
      return [];
    case 'replace':
      return action.items;
    default:
      return state;
  }
}

/** Totals in öre. VAT is summed per line (per-line VAT rate), never recomputed on the sum. */
export function cartTotals(items: CartItem[]): CartTotals {
  return items.reduce<CartTotals>(
    (acc, i) => {
      acc.count += i.quantity;
      acc.inclMomsOre += i.unitInclMomsOre * i.quantity;
      acc.exMomsOre += i.unitExMomsOre * i.quantity;
      acc.vatOre += (i.unitInclMomsOre - i.unitExMomsOre) * i.quantity;
      return acc;
    },
    { count: 0, inclMomsOre: 0, exMomsOre: 0, vatOre: 0 },
  );
}
