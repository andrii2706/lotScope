"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api.ts";
import type { RepairShop, RepairShopInput, ReportShopsData, ShopRequestCreated } from "@/types/shops";

export async function loadShops(): Promise<RepairShop[]> {
  return (await api<{ shops: RepairShop[] }>("/api/shops")).shops;
}

export async function saveShop(id: string | null, input: RepairShopInput): Promise<void> {
  if (id) await api(`/api/shops/${encodeURIComponent(id)}`, { method: "PUT", body: input });
  else await api("/api/shops", { method: "POST", body: input });
}

export async function removeShop(id: string): Promise<void> {
  await api(`/api/shops/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function sendToShop(reportId: string, shopId: string): Promise<ShopRequestCreated> {
  return api<ShopRequestCreated>(`/api/reports/${encodeURIComponent(reportId)}/shops`, { method: "POST", body: { shopId } });
}

export function useReportShops(reportId: string, enabled: boolean): { data: ReportShopsData | null; reload: () => void } {
  const [state, setState] = useState<{ id: string; data: ReportShopsData } | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    api<ReportShopsData>(`/api/reports/${encodeURIComponent(reportId)}/shops`)
      .then((data) => alive && setState({ id: reportId, data }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [reportId, enabled, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data: enabled && state?.id === reportId ? state.data : null, reload };
}
