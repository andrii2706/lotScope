"use client";

import { useSyncExternalStore } from "react";

export type ReportMode = "self" | "client";

const KEY = "lotscope.reportMode";
const listeners = new Set<() => void>();

function read(): ReportMode {
  try {
    return localStorage.getItem(KEY) === "client" ? "client" : "self";
  } catch {
    return "self";
  }
}

export function setReportMode(mode: ReportMode) {
  try {
    localStorage.setItem(KEY, mode);
  } catch {}
  for (const l of listeners) l();
}

export function useReportMode(): ReportMode {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => "self",
  );
}
