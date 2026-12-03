"use client";

import { useEffect, useSyncExternalStore } from "react";

let title = "";
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setCrumb(next: string) {
  if (next === title) return;
  title = next;
  emit();
}

export function useCrumbTitle(next: string | null | undefined) {
  useEffect(() => {
    setCrumb(next ?? "");
    return () => setCrumb("");
  }, [next]);
}

export const useCrumb = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => title,
    () => "",
  );
