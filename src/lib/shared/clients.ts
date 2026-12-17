import type { ClientEventKind, ClientStatus, ClientWish, ContactChannel } from "@/types/clients";
import { L, t } from "./i18n.ts";
import { MAKES } from "./cars.ts";

export const CLIENT_STATUSES: ClientStatus[] = ["new", "searching", "options", "bidding", "bought", "delivered", "lost"];
export const OPEN_STATUSES: ClientStatus[] = ["new", "searching", "options", "bidding"];

export const STATUS_LABEL: Record<ClientStatus, string> = L({
  new: "Новий",
  searching: "У пошуку",
  options: "Підібрано варіанти",
  bidding: "Ставка",
  bought: "Куплено",
  delivered: "Доставлено",
  lost: "Відмова",
});

export const STATUS_TONE: Record<ClientStatus, "info" | "warn" | "good" | "bad" | "muted"> = {
  new: "info",
  searching: "info",
  options: "info",
  bidding: "warn",
  bought: "good",
  delivered: "good",
  lost: "muted",
};

export const EVENT_KINDS: Exclude<ClientEventKind, "status">[] = ["call", "missed", "viber", "telegram", "whatsapp", "instagram", "sms", "email", "meeting", "note"];

export const INTERACTION_KINDS: ClientEventKind[] = ["call", "telegram", "viber", "whatsapp", "instagram", "sms", "email", "meeting"];

export const INTERACTION_SQL = `(${INTERACTION_KINDS.map((k) => `'${k}'`).join(", ")})`;

export const CONTACT_CHANNELS: ContactChannel[] = ["phone", "viber", "telegram", "whatsapp", "instagram", "sms", "email"];

export const CHANNEL_LABEL: Record<ContactChannel, string> = L({
  phone: "Дзвінок",
  viber: "Viber",
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  sms: "SMS",
  email: "Email",
});

export const isChannel = (v: unknown): v is ContactChannel => typeof v === "string" && (CONTACT_CHANNELS as string[]).includes(v);

export function kindOfChannel(c: ContactChannel): Exclude<ClientEventKind, "status"> {
  return c === "phone" ? "call" : c;
}

export function channelCounts(events: { kind: ClientEventKind }[]): { kind: ClientEventKind; count: number }[] {
  const order: ClientEventKind[] = [...INTERACTION_KINDS, "missed"];
  return order.map((kind) => ({ kind, count: events.filter((e) => e.kind === kind).length })).filter((x) => x.count > 0);
}

export const KIND_LABEL: Record<ClientEventKind, string> = L({
  call: "Дзвінок",
  missed: "Без відповіді",
  telegram: "Telegram",
  viber: "Viber",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  sms: "SMS",
  email: "Email",
  meeting: "Зустріч",
  note: "Нотатка",
  status: "Зміна статусу",
  portal: "Кабінет клієнта",
});

export const EMPTY_WISH: ClientWish = {
  cars: "",
  yearFrom: 0,
  yearTo: 0,
  budgetUsd: 0,
  fuel: "",
  transmission: "",
  drive: "",
  maxMileageKm: 0,
  damage: "",
  deadline: "",
  note: "",
};

export const isClientStatus = (v: unknown): v is ClientStatus => typeof v === "string" && (CLIENT_STATUSES as string[]).includes(v);
export const isEventKind = (v: unknown): v is ClientEventKind => typeof v === "string" && (EVENT_KINDS as string[]).includes(v);

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max) : "");
const num = (v: unknown, max: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), max) : 0;
};

export function normalizeWish(input: unknown): ClientWish {
  const w = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  let yearFrom = num(w.yearFrom, 2100);
  let yearTo = num(w.yearTo, 2100);
  if (yearFrom && yearTo && yearFrom > yearTo) [yearFrom, yearTo] = [yearTo, yearFrom];
  const deadline = str(w.deadline, 10);
  return {
    cars: str(w.cars, 300),
    yearFrom,
    yearTo,
    budgetUsd: num(w.budgetUsd, 10_000_000),
    fuel: str(w.fuel, 40),
    transmission: str(w.transmission, 40),
    drive: str(w.drive, 40),
    maxMileageKm: num(w.maxMileageKm, 2_000_000),
    damage: str(w.damage, 200),
    deadline: /^\d{4}-\d{2}-\d{2}$/.test(deadline) ? deadline : "",
    note: str(w.note, 2000),
  };
}

export function cleanText(v: unknown, max: number): string {
  return str(v, max);
}

export function phoneDigits(phone: string): string {
  return phone.replace(/[^\d]/g, "");
}

export function splitCar(text: string): { make: string; model: string } {
  const first = text.split(/[,;\n]/)[0]?.trim() ?? "";
  if (!first) return { make: "", model: "" };
  const lower = first.toLowerCase();
  const make = [...MAKES].sort((a, b) => b.length - a.length).find((m) => lower === m.toLowerCase() || lower.startsWith(`${m.toLowerCase()} `));
  if (!make) {
    const [head, ...rest] = first.split(/\s+/);
    return { make: head, model: rest.join(" ") };
  }
  return { make, model: first.slice(make.length).trim() };
}

export function searchHrefFromWish(wish: ClientWish, clientId: string): string {
  const { make, model } = splitCar(wish.cars);
  const params = new URLSearchParams();
  if (make) params.set("make", make);
  if (model) params.set("model", model);
  if (wish.yearFrom) params.set("yearFrom", String(wish.yearFrom));
  if (wish.yearTo) params.set("yearTo", String(wish.yearTo));
  if (wish.maxMileageKm) params.set("maxMiles", String(Math.round(wish.maxMileageKm / 1.609344 / 1000) * 1000));
  params.set("client", clientId);
  return `/search?${params.toString()}`;
}

export interface ContactLink {
  kind: "phone" | "telegram" | "viber" | "whatsapp" | "email" | "instagram";
  label: string;
  href: string;
}

export function contactLinks(c: { phone: string; email: string; messenger: string; instagram?: string }): ContactLink[] {
  const links: ContactLink[] = [];
  const digits = phoneDigits(c.phone);
  if (digits.length >= 9) {
    links.push({ kind: "phone", label: t("Подзвонити"), href: `tel:+${digits}` });
    links.push({ kind: "viber", label: "Viber", href: `viber://chat?number=%2B${digits}` });
    links.push({ kind: "whatsapp", label: "WhatsApp", href: `https://wa.me/${digits}` });
  }
  const handle = /^@?([A-Za-z][A-Za-z0-9_]{3,31})$/.exec(c.messenger.trim());
  if (handle) links.push({ kind: "telegram", label: "Telegram", href: `https://t.me/${handle[1]}` });
  else if (digits.length >= 9) links.push({ kind: "telegram", label: "Telegram", href: `https://t.me/+${digits}` });
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) links.push({ kind: "email", label: "Email", href: `mailto:${c.email.trim()}` });
  const instagram = normalizeInstagram(c.instagram);
  if (instagram) {
    links.push({
      kind: "instagram",
      label: "Instagram",
      href: `https://www.instagram.com/${instagram}/`,
    });
  }
  return links;
}

export function isOverdue(nextAt: string | null, done: boolean, now = Date.now()): boolean {
  if (!nextAt || done) return false;
  const at = Date.parse(nextAt);
  return Number.isFinite(at) && at < now;
}

export function wishSummary(wish: ClientWish): string {
  const years = wish.yearFrom && wish.yearTo ? `${wish.yearFrom}–${wish.yearTo}` : wish.yearFrom ? t("від {v0}", { v0: wish.yearFrom }) : wish.yearTo ? t("до {v0}", { v0: wish.yearTo }) : "";
  return [wish.cars, years].filter(Boolean).join(" · ");
}

export const STALE_DAYS = 7;
const DAY_MS = 86_400_000;

export interface ContactFreshness {
  level: "today" | "fresh" | "aging" | "stale" | "never";
  days: number;
}

export function noAnswerSince(c: { lastContactAt: string | null; lastAttemptAt?: string | null }): string | null {
  if (!c.lastAttemptAt) return null;
  const attempt = Date.parse(c.lastAttemptAt);
  const contact = c.lastContactAt ? Date.parse(c.lastContactAt) : 0;
  return attempt > contact ? c.lastAttemptAt : null;
}

export function contactFreshness(c: { lastContactAt: string | null; createdAt: string; status: ClientStatus }, now = Date.now()): ContactFreshness | null {
  if (!OPEN_STATUSES.includes(c.status)) return null;
  const last = c.lastContactAt ? Date.parse(c.lastContactAt) : NaN;
  if (!Number.isFinite(last)) {
    const age = Math.floor((now - Date.parse(c.createdAt)) / DAY_MS);
    return { level: "never", days: Math.max(0, age) };
  }
  const days = Math.max(0, Math.floor((now - last) / DAY_MS));
  const sameDay = new Date(last).toDateString() === new Date(now).toDateString();
  if (sameDay) return { level: "today", days: 0 };
  if (days < 3) return { level: "fresh", days };
  if (days < STALE_DAYS) return { level: "aging", days };
  return { level: "stale", days };
}

export function freshnessLabel(f: ContactFreshness): string {
  if (f.level === "today") return t("Контакт сьогодні");
  if (f.level === "never") return f.days > 0 ? t("Контакту ще не було · {v0} дн.", { v0: f.days }) : t("Контакту ще не було");
  if (f.days <= 1) return t("Контакт учора");
  return t("Без контакту {v0} дн.", { v0: f.days });
}

export function normalizeInstagram(value: unknown): string {
  if (typeof value !== "string") return "";

  const raw = value.trim();
  if (!raw) return "";

  const urlMatch = /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,30})\/?(?:[?#].*)?$/i.exec(raw);

  const username = (urlMatch?.[1] ?? raw).replace(/^@/, "");

  if (!/^[A-Za-z0-9._]{1,30}$/.test(username)) return "";
  if (username.startsWith(".") || username.endsWith(".") || username.includes("..")) return "";

  return username;
}