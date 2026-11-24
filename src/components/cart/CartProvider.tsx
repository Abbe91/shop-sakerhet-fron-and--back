'use client';

import { createContext, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import { cartReducer, cartTotals } from '@/lib/cart/reducer';
import type { CartItem, CartTotals } from '@/lib/cart/types';

const STORAGE_KEY = 'sakerhetab_cart_v1';

interface CartContextValue {
  items: CartItem[];
  totals: CartTotals;
  hydrated: boolean;
  add: (item: Omit<CartItem, 'id'>) => void;
  remove: (id: string) => void;
  setQuantity: (id: string, quantity: number) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, dispatch] = useReducer(cartReducer, []);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from localStorage once on mount.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) dispatch({ type: 'replace', items: JSON.parse(raw) as CartItem[] });
    } catch {
      /* ignore corrupt/unavailable storage */
    }
    setHydrated(true);
  }, []);

  // Persist after hydration so we never overwrite stored data with the initial [].
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* ignore */
    }
  }, [items, hydrated]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totals: cartTotals(items),
      hydrated,
      add: (item) =>
        dispatch({
          type: 'add',
          item: { ...item, id: globalThis.crypto?.randomUUID?.() ?? String(Date.now() + Math.random()) },
        }),
      remove: (id) => dispatch({ type: 'remove', id }),
      setQuantity: (id, quantity) => dispatch({ type: 'setQuantity', id, quantity }),
      clear: () => dispatch({ type: 'clear' }),
    }),
    [items, hydrated],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within <CartProvider>');
  return ctx;
}
