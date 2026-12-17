import type { GuestShort } from "@/types/guest";
import { t } from "./i18n.ts";

export const GUEST_TOKEN_RE = /^[A-Za-z0-9_-]{20,40}$/;
export const GUEST_REF_RE = /^g_([a-z0-9-]{1,32})$/;
export const GUEST_DAYS = 30;
export const GUEST_MAX_PHOTOS = 12;
export const GUEST_PHOTO_BYTES = 3_500_000;
export const LEAD_MAX = 200;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function guestShortText(r: GuestShort): string {
  return [
    `<b>${esc(r.title)}</b>${r.lotLabel ? ` · ${esc(r.lotLabel)}` : ""}`,
    "",
    `<b>${t("Висновок:")}</b> ${esc(r.verdict)}`,
    `<b>${t("Стан:")}</b> ${t("{v0} з 10", { v0: r.score })}${r.zone ? ` · ${esc(r.zone)}` : ""}`,
    `<b>${t("Ремонт:")}</b> ${esc(r.repair)}`,
    `<b>${t("Під ключ:")}</b> ${esc(r.turnkey)}`,
    `<b>${t("Головний ризик:")}</b> ${esc(r.risk)}`,
    "",
    `<i>${t("Оцінка ШІ за фото аукціону, не замінює огляд.")} ${t("Залишилось безкоштовних звітів: {v0} з {v1}.", { v0: r.left, v1: r.free })}</i>`,
  ].join("\n");
}

export function guestLang(code: string | undefined): "uk" | "pl" {
  return (code ?? "").toLowerCase().startsWith("pl") ? "pl" : "uk";
}

export function leadContact(text: string): string {
  return text.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, LEAD_MAX);
}
