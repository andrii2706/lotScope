"use client";

import { useEffect, useSyncExternalStore } from "react";
import { endOfToday } from "./dates.ts";

export interface DueItem {
  clientId: string;
  clientName: string;
  nextStep: string;
  nextAt: string;
  late: boolean;
}

export interface DueState {
  count: number;
  overdue: number;
  matches: number;
  items: DueItem[];
}

const EMPTY: DueState = { count: 0, overdue: 0, matches: 0, items: [] };
let state: DueState = EMPTY;
const listeners = new Set<() => void>();

export async function refreshDue(): Promise<void> {
  try {
    const res = await fetch(`/api/clients/due?until=${encodeURIComponent(new Date(endOfToday()).toISOString())}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as Partial<DueState>;
    state = { count: data.count ?? 0, overdue: data.overdue ?? 0, matches: data.matches ?? 0, items: (Array.isArray(data.items) ? data.items : []).map((i) => ({ ...i, late: Date.parse(i.nextAt) < Date.now() })) };
    listeners.forEach((l) => l());
  } catch {}
}

export function useDue(enabled: boolean): DueState {
  useEffect(() => {
    if (!enabled) return;
    void refreshDue();
    const timer = setInterval(() => void refreshDue(), 120_000);
    const onFocus = () => void refreshDue();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [enabled]);
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => EMPTY,
  );
}
