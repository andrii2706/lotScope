"use client";

import { Menu as MenuIcon } from "lucide-react";
import Link from "next/link";
import { isActivePath } from "@/config/navigation";
import { t } from "@/lib/shared/i18n";
import type { Me } from "@/types/auth";
import type { NavBadge, NavItem } from "@/types/ui";
import { CreateMenu } from "./TopBar";

const PRIORITY = ["/today", "/clients", "/history", "/search", "/activity", "/expert", "/team", "/settings", "/admin"];

export function BottomNav({ nav, pathname, badges, user, onMenu }: { nav: NavItem[]; pathname: string; badges: Record<string, NavBadge>; user: Me; onMenu: () => void }) {
  const links = PRIORITY.map((href) => nav.find((n) => n.href === href)).filter((n): n is NavItem => Boolean(n)).slice(0, 3);
  const cell = (n: NavItem) => {
    const active = isActivePath(pathname, n.href);
    const badge = badges[n.href];
    return (
      <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} className={`${active ? "dock-active text-base-content" : "text-faint"}`}>
        <span className="indicator">
          {badge && badge.count > 0 && <span className={`indicator-item badge badge-xs h-4 min-w-4 px-1 font-bold ${badge.tone === "bad" ? "badge-error" : "badge-primary"}`}>{badge.count}</span>}
          <n.icon className="size-[22px]" strokeWidth={active ? 2.2 : 1.8} />
        </span>
        <span className="dock-label max-w-full truncate px-1 font-semibold">{n.label}</span>
      </Link>
    );
  };
  return (
    <nav aria-label={t("Швидка навігація")} className="dock no-print z-30 h-[calc(4.25rem+env(safe-area-inset-bottom))] border-t border-base-300 bg-base-100/95 backdrop-blur-xl lg:hidden">
      {links.slice(0, 2).map(cell)}
      <div className="!cursor-default">
        <CreateMenu user={user} fab />
      </div>
      {links.slice(2).map(cell)}
      <button type="button" onClick={onMenu} className="text-faint">
        <MenuIcon className="size-[22px]" strokeWidth={1.8} />
        <span className="dock-label font-semibold">{t("Більше")}</span>
      </button>
    </nav>
  );
}
