import { useSyncExternalStore } from 'react';

export type CartItem = {
  slug: string;
  model: string;
  key: string;
  opts: string;
  angle?: number;
  color?: string;
  qty: number;
  unit: number;
};

const KEY = 'las-cart';
let items: CartItem[] = [];
let loaded = false;
const listeners = new Set<() => void>();
const EMPTY: CartItem[] = [];

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    items = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(items)) items = [];
  } catch {
    items = [];
  }
}

function commit(next: CartItem[]) {
  items = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* storage unavailable */
  }
  listeners.forEach(l => l());
}

export const cart = {
  add(item: CartItem) {
    load();
    const hit = items.find(i => i.slug === item.slug && i.key === item.key);
    commit(
      hit
        ? items.map(i => (i === hit ? { ...i, qty: Math.min(9999, i.qty + item.qty) } : i))
        : [...items, item],
    );
  },
  setQty(index: number, qty: number) {
    commit(items.map((i, k) => (k === index ? { ...i, qty: Math.max(1, Math.min(9999, qty)) } : i)));
  },
  remove(index: number) {
    const it = items[index];
    commit(items.filter((_, k) => k !== index));
    return it;
  },
  clear() {
    commit([]);
  },
};

export function useCart() {
  return useSyncExternalStore(
    cb => {
      load();
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => {
      load();
      return items;
    },
    () => EMPTY,
  );
}
