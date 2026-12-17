"use client";

import { api } from "./api.ts";
import type { JourneyStep, PortalState } from "@/types/portal";

type PortalResponse = { portal: PortalState | null };

const base = (id: string) => `/api/clients/${encodeURIComponent(id)}`;

export const getPortal = (id: string) => api<PortalResponse>(`${base(id)}/portal`);

export const enablePortal = (id: string) => api<PortalResponse>(`${base(id)}/portal`, { method: "POST", body: {} });

export const disablePortal = (id: string) => api<PortalResponse>(`${base(id)}/portal`, { method: "DELETE" });

export const setPortalReports = (id: string, showReports: boolean) => api<PortalResponse>(`${base(id)}/portal`, { method: "PATCH", body: { showReports } });

export const setOfferBid = (id: string, reportId: string, bidUsd: number) => api<PortalResponse>(`${base(id)}/offers`, { method: "PUT", body: { reportId, bidUsd } });

export const addJourneyStep = (id: string, entry: { step: JourneyStep; at: string; note: string; photo: string | null; notify: boolean }) =>
  api<PortalResponse & { notified: { email: boolean; telegram: boolean } }>(`${base(id)}/journey`, { body: entry });

export const removeJourneyStep = (id: string, entryId: string) => api<PortalResponse>(`${base(id)}/journey?entry=${encodeURIComponent(entryId)}`, { method: "DELETE" });

export const portalUrl = (token: string) => `${window.location.origin}/c/${token}`;
