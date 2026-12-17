"use client";

import { useSyncExternalStore } from "react";
import type { ClientSummary } from "@/types/clients";

let current: ClientSummary | null = null;
let preset = "";
let sent = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function openMessage(client: ClientSummary, text = "") {
  current = client;
  preset = text;
  emit();
}

export function closeMessage(didSend = false) {
  current = null;
  if (didSend) sent += 1;
  emit();
}

export const messagePreset = () => preset;

export const useMessageTarget = () => useSyncExternalStore(subscribe, () => current, () => null);
export const useMessagesSent = () => useSyncExternalStore(subscribe, () => sent, () => 0);
