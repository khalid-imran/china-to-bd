"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ShippingMethod } from "@/db/schema";

export interface CartLine {
  key: string; // productId:skuId
  productId: string;
  skuId?: string;
  title: string;
  image: string;
  skuLabel: string;
  qty: number;
  unitBdt: number; // display estimate; the server re-prices at checkout
  weightKg?: number;
}

interface CartState {
  lines: CartLine[];
  shipping: ShippingMethod;
}

interface CartApi extends CartState {
  ready: boolean;
  count: number;
  subtotal: number;
  addLines: (lines: CartLine[]) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  setShipping: (m: ShippingMethod) => void;
}

const STORAGE_KEY = "cart:v1"; // bump the version if the shape changes
const CartContext = createContext<CartApi | null>(null);

function read(): CartState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CartState;
      if (Array.isArray(parsed.lines)) return { lines: parsed.lines, shipping: parsed.shipping === "SEA" ? "SEA" : "AIR" };
    }
  } catch {
    /* private mode / corrupted data */
  }
  return { lines: [], shipping: "AIR" };
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CartState>({ lines: [], shipping: "AIR" });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setState(read());
    setReady(true);
    const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && setState(read());
    window.addEventListener("storage", onStorage); // keep tabs in sync
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* quota / private mode */
    }
  }, [state, ready]);

  const addLines = useCallback((incoming: CartLine[]) => {
    setState((s) => {
      const map = new Map(s.lines.map((l) => [l.key, l]));
      for (const l of incoming) {
        const prev = map.get(l.key);
        map.set(l.key, prev ? { ...l, qty: Math.min(9999, prev.qty + l.qty) } : l);
      }
      return { ...s, lines: [...map.values()] };
    });
  }, []);
  const setQty = useCallback((key: string, qty: number) => {
    setState((s) => ({ ...s, lines: s.lines.map((l) => (l.key === key ? { ...l, qty: Math.max(1, Math.min(9999, qty)) } : l)) }));
  }, []);
  const remove = useCallback((key: string) => setState((s) => ({ ...s, lines: s.lines.filter((l) => l.key !== key) })), []);
  const clear = useCallback(() => setState((s) => ({ ...s, lines: [] })), []);
  const setShipping = useCallback((m: ShippingMethod) => setState((s) => ({ ...s, shipping: m })), []);

  const value = useMemo<CartApi>(() => {
    let count = 0;
    let subtotal = 0;
    for (const l of state.lines) {
      count += l.qty;
      subtotal += l.qty * l.unitBdt;
    }
    return { ...state, ready, count, subtotal, addLines, setQty, remove, clear, setShipping };
  }, [state, ready, addLines, setQty, remove, clear, setShipping]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
