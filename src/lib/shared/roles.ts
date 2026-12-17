import type { Actor, Permission, Role } from "@/types/auth";
import { L } from "./i18n.ts";
export const ROLES: Role[] = ["superadmin", "admin", "lead", "manager", "expert", "user"];

const MATRIX: Record<Role, Permission[]> = {
  superadmin: ["console", "search", "analyze", "reports", "reportsAll", "save", "pdf", "expert", "settings", "clients", "audit"],
  admin: ["reports", "reportsAll", "team", "activity", "accuracy", "settings", "clients", "audit", "billing"],
  lead: ["search", "analyze", "reports", "save", "pdf", "team", "activity", "accuracy", "clients", "audit"],
  manager: ["search", "analyze", "reports", "save", "pdf", "activity", "clients"],
  expert: ["reports", "reportsAll", "expert"],
  user: ["search", "analyze", "reports", "save", "pdf", "settings", "activity", "clients"],
};

export function can(actor: Actor | null | undefined, permission: Permission): boolean {
  return Boolean(actor && MATRIX[actor.role].includes(permission));
}

export function allows(role: Role, permission: Permission): boolean {
  return MATRIX[role].includes(permission);
}

export const ROLE_LABEL: Record<Role, string> = L({
  superadmin: "Супер адмін",
  admin: "Адмін компанії",
  lead: "Керівник команди",
  manager: "Менеджер з пошуку",
  expert: "Технічний спеціаліст СТО",
  user: "Користувач",
});

export const ROLE_HINT: Record<Role, string> = L({
  superadmin: "Створює та видаляє компанії й профілі, бачить журнал дій.",
  admin: "Створює команди, призначає керівників, запрошує та видаляє людей, бачить усі звіти й дії компанії.",
  lead: "Шукає й аналізує лоти, бачить звіти та дії менеджерів своєї команди, запрошує й вимикає їх.",
  manager: "Шукає лоти, робить аналіз, веде клієнтів, зберігає звіти та формує PDF.",
  expert: "Перевіряє звіти й додає поправки, які роблять оцінки точнішими.",
  user: "Шукає лоти, робить аналіз, зберігає звіти та формує PDF.",
});

export const INVITABLE_BY_ADMIN: Role[] = ["lead", "manager", "expert"];
export const INVITABLE_BY_LEAD: Role[] = ["manager"];
export const INVITABLE_BY_SUPERADMIN: Role[] = ["admin", "manager", "expert"];

const ROUTES: [string, Permission][] = [
  ["/admin", "console"],
  ["/search", "search"],
  ["/history", "reports"],
  ["/report", "reports"],
  ["/expert", "expert"],
  ["/settings", "settings"],
  ["/team", "team"],
  ["/activity", "activity"],
  ["/accuracy", "accuracy"],
  ["/clients", "clients"],
  ["/compare", "reports"],
  ["/sales", "clients"],
  ["/today", "clients"],
  ["/audit", "audit"],
  ["/billing/invoice", "reports"],
  ["/billing", "billing"],
];

export function routePermission(pathname: string): Permission | null {
  if (pathname === "/") return "analyze";
  const hit = ROUTES.find(([p]) => pathname === p || pathname.startsWith(`${p}/`));
  return hit ? hit[1] : null;
}

export function homeFor(role: Role): string {
  switch (role) {
    case "superadmin":
      return "/admin";
    case "admin":
      return "/activity";
    case "expert":
      return "/expert";
    default:
      return "/today";
  }
}
