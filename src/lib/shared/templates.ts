import type { MessageTemplate } from "@/types/report";
import { t } from "./i18n.ts";

export const MAX_TEMPLATES = 20;

export const TEMPLATE_VARS = ["name", "car", "budget", "manager", "company", "report"] as const;
export type TemplateVar = (typeof TEMPLATE_VARS)[number];

export function templateVarLabel(v: TemplateVar): string {
  return {
    name: t("ім'я клієнта"),
    car: t("авто з запиту"),
    budget: t("бюджет"),
    manager: t("ваше ім'я"),
    company: t("назва компанії"),
    report: t("посилання на звіт"),
  }[v];
}

export function defaultTemplates(): MessageTemplate[] {
  return [
    { id: "hello", title: t("Знайомство"), body: t("Добрий день, {name}! Це {manager}, {company}. Підбираю для вас {car} у бюджеті до {budget}. Коли зручно обговорити варіанти?") },
    { id: "options", title: t("Варіанти лотів"), body: t("{name}, надсилаю варіант під ваш запит: {report} Подивіться, будь ласка. Якщо подобається, перевірю історію й підготую ставку.") },
    { id: "bid", title: t("Ставку зроблено"), body: t("{name}, ставку на лот зроблено. Щойно торги завершаться, напишу результат.") },
    { id: "bought", title: t("Авто куплено"), body: t("{name}, вітаю, авто ваше! Далі доставка: надішлю трекінг, щойно авто виїде з аукціону.") },
  ];
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max) : "");

export function sanitizeTemplates(raw: unknown): MessageTemplate[] {
  if (!Array.isArray(raw)) return [];
  const out: MessageTemplate[] = [];
  const seen = new Set<string>();
  for (const item of raw.slice(0, MAX_TEMPLATES)) {
    const o = (item ?? {}) as Record<string, unknown>;
    const title = str(o.title, 60);
    const body = str(o.body, 1000);
    if (!title || !body) continue;
    let id = str(o.id, 24).replace(/[^a-z0-9-]/gi, "") || `t${out.length + 1}`;
    while (seen.has(id)) id = `${id}x`;
    seen.add(id);
    out.push({ id, title, body });
  }
  return out;
}

export function templatesOf(saved: MessageTemplate[] | undefined): MessageTemplate[] {
  return saved && saved.length ? saved : defaultTemplates();
}

export function fillTemplate(body: string, vars: Partial<Record<TemplateVar, string>>): string {
  return body
    .replace(/\{(name|car|budget|manager|company|report)\}/g, (_, key: TemplateVar) => (vars[key] ?? "").trim())
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ ([,.!?])/g, "$1")
    .trim();
}
