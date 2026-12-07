"use client";

import Link from "next/link";
import { NAV_GROUPS, isActivePath } from "@/config/navigation";
import type { NavBadge, NavItem } from "@/types/ui";

export function NavList({
  items,
  pathname,
  loading,
  onPick,
  badges,
  dark = false,
  collapsed = false,
}: {
  items: NavItem[];
  pathname: string;
  loading?: boolean;
  onPick?: () => void;
  badges?: Record<string, NavBadge>;
  dark?: boolean;
  collapsed?: boolean;
}) {
  if (loading) {
    return (
      <ul aria-hidden className="flex flex-col gap-1.5 px-1 pt-1">
        {[72, 60, 84, 52, 66].map((w, i) => (
          <li key={i} className="flex h-8 items-center gap-2.5 px-1.5">
            <span className="skeleton size-[18px] rounded-md" />
            {!collapsed && <span className="skeleton h-3 rounded" style={{ width: `${w}%` }} />}
          </li>
        ))}
      </ul>
    );
  }
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: items.filter((i) => i.group === g.id) })).filter((g) => g.items.length > 0);
  const tone = dark ? "text-chrome-text [--menu-active-bg:var(--color-base-300)] [--menu-active-fg:#fff]" : "[--menu-active-bg:var(--color-base-200)] [--menu-active-fg:var(--color-base-content)]";
  return (
    <ul className={`menu w-full gap-0.5 p-0 text-sm ${tone}`}>
      {groups.map((g, gi) => (
        <li key={g.id} className={gi > 0 ? "mt-3" : ""}>
          {collapsed ? (
            <span aria-hidden className="pointer-events-none mx-auto mb-1 h-px w-6 bg-base-300 p-0" />
          ) : (
            <h2 className={`menu-title px-3 pb-1 pt-0 text-[11px] font-semibold uppercase tracking-[0.08em] ${dark ? "text-chrome-faint" : "text-faint"}`}>{g.label}</h2>
          )}
          <ul className="m-0 gap-0.5 p-0 before:hidden">
            {g.items.map((item) => {
              const active = isActivePath(pathname, item.href);
              const Icon = item.icon;
              const badge = badges?.[item.href];
              return (
                <li key={item.href} className={collapsed ? "tooltip tooltip-right" : ""} data-tip={collapsed ? item.label : undefined}>
                  <Link
                    href={item.href}
                    onClick={onPick}
                    aria-current={active ? "page" : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    className={`relative rounded-[10px] py-2 font-medium ${collapsed ? "justify-center px-0" : "px-3"}`}
                  >
                    {active && dark && <span aria-hidden className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-secondary" />}
                    <Icon className="size-[18px] shrink-0" strokeWidth={1.9} />
                    {!collapsed && <span className="flex-1">{item.label}</span>}
                    {badge && badge.count > 0 && (
                      <span title={badge.label} className={`badge badge-sm font-bold ${collapsed ? "absolute right-1 top-0.5 px-1" : ""} ${badge.tone === "bad" ? "badge-error" : dark ? "badge-secondary" : "badge-primary"}`}>
                        <span className="sr-only">{badge.label}: </span>
                        {badge.count}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}
