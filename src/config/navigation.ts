import { Activity, Contact, CreditCard, Crosshair, FileText, HandCoins, House, Plus, ScrollText, Search, Settings2, ShieldCheck, Users, Wrench } from "lucide-react";
import type { NavGroup, NavItem } from "@/types/ui";
import { L } from "@/lib/shared/i18n";

export const BARE_PATHS = ["/login", "/invite", "/forgot-password", "/reset-password"];

export const AUTH_PHOTO = "https://images.unsplash.com/photo-1734946026733-0c31b42d970f?fm=jpg&q=70&w=1800&auto=format&fit=crop";

export const NAV: NavItem[] = L([
  { href: "/today", label: "Сьогодні", icon: House, permission: "clients", group: "work" },
  { href: "/clients", label: "Клієнти", icon: Contact, permission: "clients", group: "work" },
  { href: "/", label: "Новий аналіз", icon: Plus, permission: "analyze", group: "work" },
  { href: "/search", label: "Пошук лотів", icon: Search, permission: "search", group: "work" },
  { href: "/history", label: "Звіти", icon: FileText, permission: "reports", group: "work" },
  { href: "/expert", label: "Експерт СТО", icon: Wrench, permission: "expert", group: "work" },
  { href: "/sales", label: "Продажі", icon: HandCoins, permission: "clients", group: "analytics" },
  { href: "/activity", label: "Ефективність", icon: Activity, permission: "activity", group: "analytics" },
  { href: "/accuracy", label: "Точність оцінок", icon: Crosshair, permission: "accuracy", group: "analytics" },
  { href: "/team", label: "Команда", icon: Users, permission: "team", group: "manage" },
  { href: "/audit", label: "Журнал дій", icon: ScrollText, permission: "audit", group: "manage" },
  { href: "/settings", label: "Налаштування", icon: Settings2, permission: "settings", group: "manage" },
  { href: "/billing", label: "Оплата", icon: CreditCard, permission: "billing", group: "manage" },
  { href: "/admin", label: "Консоль", icon: ShieldCheck, permission: "console", group: "manage" },
]);

export const NAV_GROUPS: { id: NavGroup; label: string }[] = L([
  { id: "work", label: "Робота" },
  { id: "analytics", label: "Аналітика" },
  { id: "manage", label: "Керування" },
]);

export const EXTRA_CRUMBS: Record<string, string> = L({
  "/compare": "Порівняння звітів",
  "/me": "Мій профіль",
});

export const PUBLIC_PATHS = ["/r", "/review", "/c", "/g", "/s"];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function isBarePath(pathname: string): boolean {
  return BARE_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`) || (href === "/history" && (pathname.startsWith("/report/") || pathname.startsWith("/compare")));
}
