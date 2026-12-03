"use client";

import { useSyncExternalStore } from "react";
import type { ClientSummary } from "@/types/clients";

export interface ClientFormRequest {
  client: ClientSummary | null;
  resolve: (saved: ClientSummary | null) => void;
}

let current: ClientFormRequest | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function openClientForm(client: ClientSummary | null = null): Promise<ClientSummary | null> {
  current?.resolve(null);
  return new Promise((resolve) => {
    current = { client, resolve };
    emit();
  });
}

export function closeClientForm(saved: ClientSummary | null) {
  const req = current;
  current = null;
  emit();
  req?.resolve(saved);
}

export const useClientForm = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
