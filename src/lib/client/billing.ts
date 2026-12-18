"use client";

import { useEffect, useState } from "react";
import { api } from "./api.ts";
import type { BlockReason, SubscriptionMode } from "@/types/billing";

export interface BillingStatusLite {
  mode: SubscriptionMode;
  blocked: BlockReason | null;
  expiring: boolean;
  active: boolean;
  until: string | null;
  left: number | null;
  pack: number | null;
  due: { month: string; dueAt: string; amount: number } | null;
}

export function useBillingStatus(enabled = true): BillingStatusLite | null {
  const [state, setState] = useState<BillingStatusLite | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    api<BillingStatusLite>("/api/billing/status")
      .then((s) => alive && setState(s))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [enabled]);
  return enabled ? state : null;
}

export const remindAdmin = () => api<{ ok: boolean; sent: boolean }>("/api/billing/remind", { body: {} });
