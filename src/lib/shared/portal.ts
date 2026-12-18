import type { ClientStatus } from "@/types/clients";
import type { JourneyEntry, JourneyStep, OfferDecision } from "@/types/portal";
import { L } from "./i18n.ts";

export const JOURNEY_STEPS: JourneyStep[] = ["paid", "to_port", "ocean", "port", "customs", "repair", "ready", "delivered"];

export const JOURNEY_LABEL: Record<JourneyStep, string> = L({
  paid: "Оплачено",
  to_port: "В дорозі до порту",
  ocean: "У морі",
  port: "У порту",
  customs: "Розмитнення",
  repair: "Ремонт",
  ready: "Готове до видачі",
  delivered: "Передано клієнту",
});

export const JOURNEY_CLIENT_LABEL: Record<JourneyStep, string> = L({
  paid: "Оплачено",
  to_port: "В дорозі до порту",
  ocean: "У морі",
  port: "У порту",
  customs: "Розмитнення",
  repair: "Ремонт",
  ready: "Готове до видачі",
  delivered: "Передано вам",
});

export const PORTAL_STAGES: ClientStatus[] = ["new", "searching", "options", "bidding", "bought", "delivered"];

export const PORTAL_STAGE_LABEL: Record<ClientStatus, string> = L({
  new: "Заявку прийнято",
  searching: "Шукаємо авто",
  options: "Підібрали варіанти",
  bidding: "Торги",
  bought: "Куплено · авто їде до вас",
  delivered: "Авто передано вам",
  lost: "Угоду закрито",
});

export const PORTAL_PATH: ClientStatus[] = ["searching", "options", "bidding", "bought", "delivered"];

export const PORTAL_PATH_LABEL: Record<string, string> = L({
  searching: "Пошук",
  options: "Варіанти",
  bidding: "Торги",
  bought: "Куплено",
  delivered: "Доставлено",
});

export const MAX_PORTAL_BID = 1_000_000;
export const JOURNEY_NOTE_MAX = 500;
export const JOURNEY_PHOTO_MAX = 1_600_000;
export const PORTAL_TG_TTL_MIN = 30;

export const isJourneyStep = (v: unknown): v is JourneyStep => typeof v === "string" && (JOURNEY_STEPS as string[]).includes(v);

export const isDecision = (v: unknown): v is OfferDecision => v === "approved" || v === "declined";

export const journeyIndex = (step: JourneyStep) => JOURNEY_STEPS.indexOf(step);

export function sortJourney<T extends Pick<JourneyEntry, "step">>(entries: T[]): T[] {
  return [...entries].sort((a, b) => journeyIndex(a.step) - journeyIndex(b.step));
}

export function currentJourney(entries: Pick<JourneyEntry, "step">[]): number {
  return entries.reduce((max, e) => Math.max(max, journeyIndex(e.step)), -1);
}

export function nextJourneyStep(entries: Pick<JourneyEntry, "step">[]): JourneyStep | null {
  return JOURNEY_STEPS[currentJourney(entries) + 1] ?? null;
}

export function stageProgress(status: ClientStatus): { done: number; total: number } {
  const total = PORTAL_STAGES.length;
  if (status === "lost") return { done: 0, total };
  return { done: PORTAL_STAGES.indexOf(status) + 1, total };
}

export function cleanBid(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/[\s,]/g, "")) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > MAX_PORTAL_BID) return null;
  return Math.round(n);
}

export function cleanDay(v: unknown): string | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : v;
}

export function maskEmail(email: string): string {
  const m = /^([^@\s]+)@([^@\s]+)$/.exec(email.trim());
  if (!m) return "";
  return `${m[1].charAt(0)}***@${m[2]}`;
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

export const canDecide = (offer: { bidUsd: number; decision: OfferDecision | null }, decision: OfferDecision) =>
  offer.decision === null && (decision === "declined" || offer.bidUsd > 0);

export const PORTAL_STATUSES_WITH_JOURNEY: ClientStatus[] = ["bought", "delivered"];
