"use client";

import { useSyncExternalStore } from "react";

let open = false;
let preset = "";
let saved = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function openQuickContact(clientId = "") {
  open = true;
  preset = clientId;
  emit();
}

export function closeQuickContact(didSave = false) {
  open = false;
  if (didSave) saved += 1;
  emit();
}

export const useQuickContactOpen = () => useSyncExternalStore(subscribe, () => open, () => false);
export const quickContactPreset = () => preset;
export const useQuickContactSaved = () => useSyncExternalStore(subscribe, () => saved, () => 0);
