"use client";

import { useSyncExternalStore } from "react";

let requests = 0;
const listeners = new Set<() => void>();

export function requestNewClient() {
  requests += 1;
  listeners.forEach((l) => l());
}

export const useNewClientRequests = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => requests,
    () => 0,
  );
