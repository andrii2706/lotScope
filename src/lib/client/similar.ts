"use client";

import { useEffect, useState } from "react";
import { api } from "./api.ts";
import type { SimilarData } from "@/types/similar";

export function useSimilar(reportId: string, enabled: boolean): SimilarData | null {
  const [state, setState] = useState<{ id: string; data: SimilarData } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    api<SimilarData>(`/api/reports/${encodeURIComponent(reportId)}/similar`)
      .then((data) => alive && setState({ id: reportId, data }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [reportId, enabled]);
  return enabled && state?.id === reportId ? state.data : null;
}
