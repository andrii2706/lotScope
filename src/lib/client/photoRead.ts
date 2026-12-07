"use client";

import { useEffect, useRef, useState } from "react";
import { fitPhotosForAnalysis } from "./images.ts";
import type { MileageUnit, PhotoReadResponse, PhotoReading } from "@/types/report";
import type { PreparedPhoto } from "@/types/system";

const DELAY_MS = 1200;
const BUDGET_CHARS = 3_600_000;

export type PhotoReadState =
  | { status: "idle" | "off" | "reading" | "failed"; key: string; reading: null }
  | { status: "done"; key: string; reading: PhotoReading };

export const photosKey = (photos: PreparedPhoto[]) => photos.map((p) => p.id).join("|");

export function usePhotoReading(photos: PreparedPhoto[], enabled: boolean, unit: MileageUnit, onRead: (reading: PhotoReading) => void): PhotoReadState {
  const key = photosKey(photos);
  const [state, setState] = useState<PhotoReadState>({ status: "idle", key: "", reading: null });
  const latest = useRef({ photos, unit, onRead });

  useEffect(() => {
    latest.current = { photos, unit, onRead };
  });

  useEffect(() => {
    const { photos: current, unit: currentUnit } = latest.current;
    if (!enabled || current.length === 0) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setState({ status: "reading", key, reading: null });
      try {
        const fitted = await fitPhotosForAnalysis(current.map((p) => p.data), BUDGET_CHARS);
        const res = await fetch("/api/analyze/read", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ unit: currentUnit, images: fitted.map((data) => ({ mediaType: "image/jpeg", data })) }),
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => null)) as PhotoReadResponse | null;
        if (controller.signal.aborted) return;
        if (!res.ok || !data) {
          console.error("[LotScope] photo read", res.status, data);
          setState({ status: "failed", key, reading: null });
          return;
        }
        if (!data.configured || !data.reading) {
          setState({ status: "off", key, reading: null });
          return;
        }
        setState({ status: "done", key, reading: data.reading });
        latest.current.onRead(data.reading);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("[LotScope] photo read", error);
        setState({ status: "failed", key, reading: null });
      }
    }, DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, enabled]);

  if (!enabled || photos.length === 0) return { status: "idle", key, reading: null };
  if (state.key !== key) return { status: "idle", key, reading: null };
  return state;
}
