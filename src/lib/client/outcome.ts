"use client";

import { useSyncExternalStore } from "react";
import type { ClientOutcome, ClientStatus, ClientSummary } from "@/types/clients";

export interface OutcomeRequest {
  client: Pick<ClientSummary, "id" | "name" | "outcome">;
  status: Extract<ClientStatus, "bought" | "delivered" | "lost">;
  resolve: (saved: ClientSummary | null) => void;
}

let current: OutcomeRequest | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function needsOutcome(status: ClientStatus, outcome: ClientOutcome | null): status is OutcomeRequest["status"] {
  if (status === "lost") return outcome?.kind !== "lost";
  if (status === "bought" || status === "delivered") return outcome?.kind !== "bought";
  return false;
}

export function askOutcome(client: OutcomeRequest["client"], status: OutcomeRequest["status"]): Promise<ClientSummary | null> {
  current?.resolve(null);
  return new Promise((resolve) => {
    current = { client, status, resolve };
    emit();
  });
}

export function closeOutcome(saved: ClientSummary | null) {
  const req = current;
  current = null;
  emit();
  req?.resolve(saved);
}

export const useOutcomeRequest = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
