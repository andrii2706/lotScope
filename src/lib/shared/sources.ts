import { L } from "./i18n.ts";

export const CLIENT_SOURCES = ["instagram", "facebook", "tiktok", "telegram", "site", "google", "autoria", "olx", "referral", "repeat", "call", "office", "other"] as const;

export type ClientSource = (typeof CLIENT_SOURCES)[number];

export const SOURCE_LABEL: Record<ClientSource, string> = L({
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  telegram: "Telegram-канал",
  site: "Сайт",
  google: "Google",
  autoria: "AUTO.RIA",
  olx: "OLX",
  referral: "Рекомендація",
  repeat: "Повторний клієнт",
  call: "Вхідний дзвінок",
  office: "Прийшов в офіс",
  other: "Інше",
});

const PATTERNS: [ClientSource, RegExp][] = [
  ["instagram", /insta|інста/i],
  ["facebook", /facebook|^fb$|фейсбук/i],
  ["tiktok", /tik ?tok|тікток|тiкток/i],
  ["telegram", /telegram|телеграм/i],
  ["autoria", /auto\.?ria|авторіа|авторіа/i],
  ["olx", /olx|олх/i],
  ["google", /google|гугл/i],
  ["site", /^(сайт|site|website|strona|сайт компанії)$/i],
  ["referral", /рекоменд|порад|знайом|referral|polecen/i],
  ["repeat", /повторн|постійн|repeat|stały/i],
  ["call", /дзвін|дзвон|call|telefon/i],
  ["office", /офіс|office|biuro/i],
];

export const isSource = (v: unknown): v is ClientSource => typeof v === "string" && (CLIENT_SOURCES as readonly string[]).includes(v);

export function sourceKey(raw: string): ClientSource | "" {
  const s = raw.trim();
  if (!s) return "";
  if (isSource(s)) return s;
  return PATTERNS.find(([, re]) => re.test(s))?.[0] ?? "other";
}

export function normalizeSource(raw: unknown): string {
  const s = typeof raw === "string" ? raw.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 80) : "";
  if (!s) return "";
  const key = sourceKey(s);
  return key && key !== "other" ? key : s;
}

export function sourceLabel(raw: string): string {
  const key = sourceKey(raw);
  if (!key) return "";
  if (key === "other" && !isSource(raw.trim())) return raw.trim();
  return SOURCE_LABEL[key];
}

export interface SourceRow {
  source: ClientSource;
  clients: number;
  bought: number;
  lost: number;
  revenueUsd: number;
}

export function sourceRows(clients: { source: string; status: string; priceUsd?: number }[]): SourceRow[] {
  const map = new Map<ClientSource, SourceRow>();
  for (const c of clients) {
    const key = sourceKey(c.source) || "other";
    const row = map.get(key) ?? { source: key, clients: 0, bought: 0, lost: 0, revenueUsd: 0 };
    row.clients += 1;
    if (c.status === "bought" || c.status === "delivered") {
      row.bought += 1;
      row.revenueUsd += c.priceUsd ?? 0;
    }
    if (c.status === "lost") row.lost += 1;
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.clients - a.clients || b.bought - a.bought);
}
