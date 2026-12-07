"use client";

import { api } from "./api.ts";
import { refreshDue } from "./due.ts";
import { preparePhoto } from "./images.ts";
import { t } from "../shared/i18n.ts";
import type { ClientOutcome, ClientDetail, ClientInput, ClientsResponse, ClientStatus, ClientSummary, ClientEventKind, ClientFileMeta } from "@/types/clients";
import type { TodayData } from "@/types/today";
import type { AuditPage } from "@/types/admin";

const MAX_PDF_BYTES = 3 * 1024 * 1024;

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      resolve(url.slice(url.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error(t("Не вдалося прочитати {v0}", { v0: file.name })));
    reader.readAsDataURL(file);
  });
}

export async function fileToUpload(file: File): Promise<{ name: string; mediaType: string; data: string }> {
  if (file.type === "application/pdf") {
    if (file.size > MAX_PDF_BYTES) throw new Error(t("{v0}: PDF більший за 3 МБ.", { v0: file.name }));
    return { name: file.name, mediaType: "application/pdf", data: await readBase64(file) };
  }
  if (file.type.startsWith("image/")) {
    const photo = await preparePhoto(file);
    return { name: file.name.replace(/\.[^.]+$/, "") + ".jpg", mediaType: "image/jpeg", data: photo.data };
  }
  throw new Error(t("{v0}: підтримуються PDF і зображення.", { v0: file.name }));
}

export function listClients(filters: { status?: string; owner?: string; q?: string } = {}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) if (v) params.set(k, v);
  const qs = params.toString();
  return api<ClientsResponse>(`/api/clients${qs ? `?${qs}` : ""}`);
}

export const getOwners = () => api<ClientsResponse>("/api/clients?only=owners");

export const getClient = (id: string) => api<ClientDetail>(`/api/clients/${id}`);

export const createClient = (input: ClientInput) => api<{ client: ClientSummary }>("/api/clients", { body: input });

export const updateClient = (id: string, patch: Partial<ClientInput> & { status?: ClientStatus; outcome?: ClientOutcome }) =>
  api<{ client: ClientSummary }>(`/api/clients/${id}`, { method: "PATCH", body: patch });

export const deleteClient = (id: string) => api<{ ok: boolean }>(`/api/clients/${id}`, { method: "DELETE" });

const thenDue = <T,>(p: Promise<T>): Promise<T> => p.then((v) => (void refreshDue(), v));

export const addClientEvent = (id: string, event: { kind: Exclude<ClientEventKind, "status">; body: string; happenedAt: string; nextStep: string; nextAt: string }) =>
  thenDue(api<{ id: string }>(`/api/clients/${id}/events`, { body: event }));

export const setNextDone = (id: string, eventId: string, done: boolean) => thenDue(api<{ ok: boolean }>(`/api/clients/${id}/events`, { method: "PATCH", body: { eventId, done } }));

export const uploadClientFile = (id: string, file: { name: string; mediaType: string; data: string }, eventId?: string) =>
  api<{ file: ClientFileMeta }>(`/api/clients/${id}/files`, { body: { ...file, eventId } });

export const getToday = () => api<TodayData>("/api/today");

export function auditQuery(f: { q?: string; user?: string; group?: string; period?: string; client?: string; before?: string }): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) qs.set(k, v);
  return qs.toString();
}

export const getAudit = (f: Parameters<typeof auditQuery>[0]) => api<AuditPage>(`/api/audit?${auditQuery(f)}`);

export const linkReport = (reportId: string, clientId: string | null) =>
  api<{ ok: boolean; clientId: string | null; clientName: string | null }>(`/api/reports/${reportId}`, { method: "PATCH", body: { clientId } });
