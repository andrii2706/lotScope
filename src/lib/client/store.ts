"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_SETTINGS } from "../shared/defaults.ts";
import { onUserChange } from "./me.ts";
import { responseMessage, NETWORK_MESSAGE } from "../shared/errors.ts";
import type { HistoryDoc, HistoryFile, Report, Settings } from "@/types/report";
import { t } from "../shared/i18n.ts";

const PREFS_KEY = "lotscope.prefs.v1";
const LOCAL_KEYS = ["theme", "expertName"] as const;

type Prefs = Pick<Settings, (typeof LOCAL_KEYS)[number]> & { themeSet?: boolean };
const localOf = (p: Prefs): Pick<Settings, (typeof LOCAL_KEYS)[number]> => ({ theme: p.theme, expertName: p.expertName });

interface State {
  loaded: boolean;
  server: Report[];
  remote: Partial<Settings>;
  canSave: boolean;
}

const listeners = new Set<() => void>();
let state: State = { loaded: false, server: [], remote: {}, canSave: false };
let ephemeral: Report[] = [];
let prefs: Prefs | null = null;
let combinedReports: Report[] = [];
let combinedSettings: Settings = DEFAULT_SETTINGS;
let currentUser: string | null = null;
let generation = 0;

const NO_REPORTS: Report[] = [];

function notify() {
  combinedReports = [...ephemeral, ...state.server.filter((r) => !ephemeral.some((e) => e.id === r.id))];
  combinedSettings = { ...DEFAULT_SETTINGS, ...state.remote, ...localOf(readPrefs()) };
  listeners.forEach((l) => l());
}

function readPrefs(): Prefs {
  if (prefs) return prefs;
  let stored: Partial<Prefs> = {};
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    stored = raw ? (JSON.parse(raw) as Partial<Prefs>) : {};
  } catch {
    stored = {};
  }
  const chosen = stored.themeSet === true && (stored.theme === "light" || stored.theme === "dark" || stored.theme === "system");
  prefs = { theme: chosen ? stored.theme! : DEFAULT_SETTINGS.theme, expertName: stored.expertName ?? "", themeSet: chosen };
  return prefs;
}

function writePrefs(next: Prefs) {
  prefs = next;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    return;
  }
}

async function load() {
  const run = ++generation;
  const [reports, settings] = await Promise.all([
    fetch("/api/reports", { cache: "no-store" }).then((r) => (r.ok ? (r.json() as Promise<{ reports: Report[]; canSave: boolean }>) : null)).catch(() => null),
    fetch("/api/settings", { cache: "no-store" }).then((r) => (r.ok ? (r.json() as Promise<{ settings: Partial<Settings> }>) : null)).catch(() => null),
  ]);
  if (run !== generation) return;
  state = { loaded: true, server: reports?.reports ?? [], remote: settings?.settings ?? {}, canSave: reports?.canSave ?? false };
  notify();
}

export function refreshReports(): Promise<void> {
  return currentUser ? load() : Promise.resolve();
}

function reset(userId: string | null) {
  if (userId === currentUser && state.loaded) return;
  currentUser = userId;
  ephemeral = [];
  state = { loaded: false, server: [], remote: {}, canSave: false };
  generation++;
  notify();
  if (userId) void load();
  else {
    state = { ...state, loaded: true };
    notify();
  }
}

if (typeof window !== "undefined") onUserChange(reset);

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    subscribe,
    () => {
      if (!state.loaded && combinedSettings === DEFAULT_SETTINGS) combinedSettings = { ...DEFAULT_SETTINGS, ...localOf(readPrefs()) };
      return combinedSettings;
    },
    () => DEFAULT_SETTINGS,
  );
}

export function useReports(): Report[] {
  return useSyncExternalStore(subscribe, () => combinedReports, () => NO_REPORTS);
}

export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => state.loaded,
    () => false,
  );
}

export function getSettings(): Settings {
  return combinedSettings === DEFAULT_SETTINGS ? { ...DEFAULT_SETTINGS, ...localOf(readPrefs()) } : combinedSettings;
}

export function saveSettings(settings: Settings): Promise<void> {
  const current = readPrefs();
  const nextPrefs: Prefs = { theme: settings.theme, expertName: settings.expertName, themeSet: current.themeSet || settings.theme !== current.theme };
  writePrefs(nextPrefs);
  const remote = { ...settings } as Partial<Settings>;
  for (const key of LOCAL_KEYS) delete remote[key];
  const changed = (Object.keys(remote) as (keyof Settings)[]).some((k) => remote[k] !== (state.remote[k] ?? DEFAULT_SETTINGS[k]));
  if (changed) {
    state = { ...state, remote };
    notify();
    return fetch("/api/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(remote) })
      .then((r) => {
        if (!r.ok) void load();
      })
      .catch(() => void load());
  }
  notify();
  return Promise.resolve();
}

export class SaveReportError extends Error {}

export async function saveReport(report: Report, persist: boolean): Promise<Report> {
  if (!persist) {
    const draft = { ...report, saved: false };
    ephemeral = [draft, ...ephemeral.filter((r) => r.id !== draft.id)];
    notify();
    return draft;
  }
  const res = await fetch("/api/reports", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(report) }).catch(() => null);
  const data = (await res?.json().catch(() => null)) as { report?: Report; error?: string } | null;
  if (!res || !res.ok || !data?.report) throw new SaveReportError(res ? responseMessage("/api/reports", res.status, data, t("Не вдалося зберегти звіт.")) : NETWORK_MESSAGE);
  state = { ...state, server: [data.report, ...state.server.filter((r) => r.id !== data.report?.id)] };
  notify();
  return data.report;
}

export function localHistoryDocs(files: HistoryFile[]): HistoryDoc[] {
  return files.map((f) => ({ name: f.name, mediaType: f.mediaType, url: `data:${f.mediaType};base64,${f.data}` }));
}

export async function attachHistoryDocs(id: string, files: HistoryFile[]): Promise<HistoryDoc[]> {
  const docs: HistoryDoc[] = [];
  for (const file of files) {
    const res = await fetch(`/api/reports/${id}/file`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: file.name, mediaType: file.mediaType, data: file.data }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { doc?: HistoryDoc; error?: string } | null;
    if (!res || !res.ok || !data?.doc) {
      responseMessage(`/api/reports/${id}/file`, res?.status ?? 0, data, "");
      continue;
    }
    docs.push(data.doc);
  }
  state = { ...state, server: state.server.map((r) => (r.id === id ? { ...r, historyDocs: docs } : r)) };
  notify();
  return docs;
}

export function updateReport(id: string, patch: Partial<Report>) {
  const apply = (list: Report[]) => list.map((r) => (r.id === id ? { ...r, ...patch } : r));
  ephemeral = apply(ephemeral);
  state = { ...state, server: apply(state.server) };
  notify();
  if (ephemeral.some((r) => r.id === id)) return;
  const body: Record<string, unknown> = {};
  if (patch.overrides) body.overrides = patch.overrides;
  if (patch.expert) body.expert = patch.expert;
  if (patch.expert && patch.review?.status === "approved" && patch.review.outcome) body.approve = patch.review.outcome;
  if ("actualRepair" in patch) body.actualRepair = patch.actualRepair ?? null;
  if (!Object.keys(body).length) return;
  void fetch(`/api/reports/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
    .then((r) => {
      if (!r.ok) void load();
    })
    .catch(() => void load());
}

export function deleteReport(id: string) {
  const wasLocal = ephemeral.some((r) => r.id === id);
  ephemeral = ephemeral.filter((r) => r.id !== id);
  state = { ...state, server: state.server.filter((r) => r.id !== id) };
  notify();
  if (!wasLocal) void fetch(`/api/reports/${id}`, { method: "DELETE" }).then((r) => !r.ok && void load()).catch(() => void load());
}
