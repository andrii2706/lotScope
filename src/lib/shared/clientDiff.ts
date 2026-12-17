import { CHANNEL_LABEL, KIND_LABEL, STATUS_LABEL, isChannel, isClientStatus, isEventKind } from "./clients.ts";
import { L, fmtDate, fmtInt, t } from "./i18n.ts";
import { LOST_REASON_LABEL, isLostReason } from "./outcome.ts";
import { JOURNEY_LABEL, isJourneyStep } from "./portal.ts";
import { sourceLabel } from "./sources.ts";
import type { AuditChange } from "@/types/admin";
import type { ClientOutcome, ClientWish } from "@/types/clients";

export interface DiffClient {
  name: string;
  phone: string;
  email: string;
  messenger: string;
  source: string;
  channel: string;
  note: string;
  status: string;
  ownerName: string | null;
  wish: ClientWish;
  outcome: ClientOutcome | null;
}

export const FIELD_LABEL: Record<string, string> = L({
  name: "Ім'я",
  phone: "Телефон",
  email: "Email",
  messenger: "Telegram",
  source: "Звідки прийшов",
  channel: "Зручний канал",
  note: "Нотатка",
  status: "Етап",
  owner: "Менеджер",
  cars: "Марка й модель",
  years: "Роки",
  budget: "Бюджет під ключ",
  mileage: "Пробіг до",
  fuel: "Пальне",
  transmission: "Коробка",
  drive: "Привід",
  damage: "Пошкодження",
  deadline: "Бажаний термін",
  wishNote: "Побажання",
  outcome: "Результат",
  contact: "Контакт",
  text: "Текст",
  nextStep: "Наступний крок",
  nextAt: "До коли",
  stepDone: "Крок виконано",
  file: "Файл",
  report: "Звіт",
  portal: "Кабінет клієнта",
  bid: "Ставка для погодження",
  journey: "Шлях авто",
  showReports: "Звіти в кабінеті",
});

const years = (w: ClientWish) => (w.yearFrom || w.yearTo ? `${w.yearFrom || ""}-${w.yearTo || ""}` : "");

export function outcomeValue(o: ClientOutcome | null): string {
  if (!o) return "";
  return o.kind === "bought" ? ["bought", o.car, o.priceUsd || ""].join("|") : ["lost", o.reason, o.note].join("|");
}

function flat(c: DiffClient): Record<string, string> {
  const w = c.wish;
  return {
    name: c.name,
    phone: c.phone,
    email: c.email,
    messenger: c.messenger,
    source: c.source,
    channel: c.channel,
    note: c.note,
    status: c.status,
    owner: c.ownerName ?? "",
    cars: w.cars,
    years: years(w),
    budget: w.budgetUsd ? String(w.budgetUsd) : "",
    mileage: w.maxMileageKm ? String(w.maxMileageKm) : "",
    fuel: w.fuel,
    transmission: w.transmission,
    drive: w.drive,
    damage: w.damage,
    deadline: w.deadline,
    wishNote: w.note,
    outcome: outcomeValue(c.outcome),
  };
}

export function clientChanges(before: DiffClient | null, after: DiffClient | null): AuditChange[] {
  const a = before ? flat(before) : {};
  const b = after ? flat(after) : {};
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  const out: AuditChange[] = [];
  for (const field of keys) {
    const from = (a[field] ?? "").slice(0, 400);
    const to = (b[field] ?? "").slice(0, 400);
    if (from !== to) out.push({ field, from, to });
  }
  return out;
}

const WISH_VALUE: Record<string, Record<string, string>> = L({
  fuel: { petrol: "Бензин", diesel: "Дизель", hybrid: "Гібрид", electric: "Електро" },
  transmission: { auto: "Автомат", manual: "Механіка" },
  drive: { fwd: "Передній", rwd: "Задній", awd: "Повний" },
});

export function fieldLabel(field: string): string {
  return FIELD_LABEL[field] ?? field;
}

export function changeValue(field: string, value: string): string {
  if (!value) return "—";
  switch (field) {
    case "status":
      return isClientStatus(value) ? STATUS_LABEL[value] : value;
    case "source":
      return sourceLabel(value);
    case "channel":
      return isChannel(value) ? CHANNEL_LABEL[value] : value;
    case "contact":
      return isEventKind(value) ? KIND_LABEL[value] : value;
    case "fuel":
    case "transmission":
    case "drive":
      return WISH_VALUE[field]?.[value] ?? value;
    case "portal":
    case "showReports":
      return value === "on" ? t("увімкнено") : value === "off" ? t("вимкнено") : value;
    case "journey":
      return isJourneyStep(value) ? JOURNEY_LABEL[value] : value;
    case "bid":
    case "budget":
      return `${fmtInt(Number(value))} $`;
    case "mileage":
      return `${fmtInt(Number(value))} ${t("км")}`;
    case "deadline":
      return /^\d{4}-\d{2}-\d{2}$/.test(value) ? fmtDate(`${value}T12:00:00Z`) : value;
    case "nextAt":
      return Number.isFinite(Date.parse(value)) ? fmtDate(value, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : value;
    case "years": {
      const [from, to] = value.split("-");
      return `${from || "…"} – ${to || "…"}`;
    }
    case "stepDone":
      return value === "true" ? t("так") : t("ні");
    case "outcome": {
      const [kind, a, b] = value.split("|");
      if (kind === "bought") return [t("Купив"), a, b ? `${fmtInt(Number(b))} $` : ""].filter(Boolean).join(" · ");
      if (kind === "lost") return [t("Відмовився"), isLostReason(a) ? LOST_REASON_LABEL[a] : a, b].filter(Boolean).join(" · ");
      return value;
    }
    default:
      return value;
  }
}
