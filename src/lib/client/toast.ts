"use client";

import { useSyncExternalStore } from "react";

export interface ToastItem {
  id: number;
  title: string;
  body?: string;
  href?: string;
  tone?: "good" | "bad" | "info";
}

let items: ToastItem[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(item: Omit<ToastItem, "id">, ms = 8000) {
  const id = ++seq;
  items = [...items.slice(-3), { ...item, id }];
  emit();
  setTimeout(() => dismissToast(id), ms);
}

export function dismissToast(id: number) {
  items = items.filter((i) => i.id !== id);
  emit();
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

const NONE: ToastItem[] = [];

export function useToasts(): ToastItem[] {
  return useSyncExternalStore(subscribe, () => items, () => NONE);
}
