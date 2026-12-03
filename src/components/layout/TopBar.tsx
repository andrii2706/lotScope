"use client";

import { Bell, ChevronDown, LogOut, MessageSquarePlus, Moon, Plus, ScanSearch, Search, Sun, UserPlus, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, MenuButton, MenuHeader, MenuLink, MenuSeparator } from "@/components/ui/Menu";
import { EXTRA_CRUMBS, isActivePath } from "@/config/navigation";
import { useCrumb } from "@/lib/client/crumb";
import type { DueState } from "@/lib/client/due";
import { requestNewClient } from "@/lib/client/newClient";
import { setPaletteOpen } from "@/lib/client/palette";
import { openQuickContact } from "@/lib/client/quickContact";
import { fmtTime, t } from "@/lib/shared/i18n";
import { ROLE_LABEL, allows } from "@/lib/shared/roles";
import type { Me } from "@/types/auth";
import type { NavItem } from "@/types/ui";
import { Logo } from "./Logo";

export function useSection(nav: NavItem[]): { label: string; href: string } | null {
  const pathname = usePathname();
  const item = nav.find((n) => isActivePath(pathname, n.href));
  if (item) return { label: item.label, href: item.href };
  const extra = Object.keys(EXTRA_CRUMBS).find((p) => pathname === p || pathname.startsWith(`${p}/`));
  return extra ? { label: EXTRA_CRUMBS[extra], href: extra } : null;
}

export function Initial({ name, className = "" }: { name: string; className?: string }) {
  return (
    <span aria-hidden className="avatar avatar-placeholder shrink-0">
      <span className={`flex items-center justify-center rounded-full font-display font-bold text-secondary ${className.includes("bg-") ? "" : "bg-neutral"} ${className}`}>
        {name.trim().charAt(0).toUpperCase() || "·"}
      </span>
    </span>
  );
}

export function TopBar({
  user,
  nav,
  due,
  collapsed,
  theme,
  onToggleTheme,
  onLogout,
}: {
  user: Me | null;
  nav: NavItem[];
  due: DueState;
  collapsed: boolean;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onLogout: () => void;
}) {
  const section = useSection(nav);
  const crumb = useCrumb();
  return (
    <header className="no-print sticky top-0 z-40 hidden h-16 lg:flex">
      <div data-theme="dark" className={`flex shrink-0 items-center bg-chrome ${collapsed ? "w-[72px] justify-center" : "w-[248px] px-3"}`}>
        <Logo onDark compact={collapsed} href={user ? homeHref(user) : "/"} />
      </div>
      <div className="navbar min-h-16 min-w-0 flex-1 gap-4 border-b border-base-300 bg-base-100/95 pl-7 pr-5 backdrop-blur">
        <nav aria-label={t("Де ви зараз")} className="breadcrumbs min-w-0 shrink overflow-hidden py-0 text-sm">
          <ul>
            {section && crumb ? (
              <>
                <li>
                  <Link href={section.href} className="text-muted">
                    {section.label}
                  </Link>
                </li>
                <li aria-current="page" className="truncate font-semibold">
                  {crumb}
                </li>
              </>
            ) : section ? (
              <li aria-current="page" className="font-semibold">
                {section.label}
              </li>
            ) : null}
          </ul>
        </nav>
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="input mx-auto w-full min-w-48 max-w-[520px] flex-1 cursor-pointer border-base-300 bg-base-200 text-faint hover:border-base-content/20"
        >
          <Search className="size-[18px]" />
          <span className="flex-1 truncate text-left">{t("Знайти клієнта, лот, VIN або звіт")}</span>
          <kbd className="kbd kbd-sm">Ctrl K</kbd>
        </button>
        {user && (
          <div className="flex shrink-0 items-center gap-1">
            <CreateMenu user={user} />
            {allows(user.role, "clients") && <Notifications due={due} />}
            <span aria-hidden className="mx-2 h-7 w-px bg-line" />
            <UserMenu user={user} theme={theme} onToggleTheme={onToggleTheme} onLogout={onLogout} />
          </div>
        )}
      </div>
    </header>
  );
}

function homeHref(user: Me) {
  return allows(user.role, "clients") ? "/today" : allows(user.role, "analyze") ? "/" : "/history";
}

export function CreateMenu({ user, fab }: { user: Me; fab?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const canAnalyze = allows(user.role, "analyze");
  const canClients = allows(user.role, "clients");
  const canSearch = allows(user.role, "search");
  if (!canAnalyze && !canClients) return null;
  return (
    <Menu
      label={t("Створити")}
      side={fab ? "top" : "bottom"}
      align={fab ? "center" : "end"}
      buttonClassName={
        fab
          ? "btn btn-secondary btn-square size-12 -translate-y-3 rounded-2xl border-0 shadow-[0_6px_16px_rgba(18,20,23,0.28)]"
          : "btn btn-primary gap-2 font-semibold"
      }
      button={
        fab ? (
          <Plus className="size-6" strokeWidth={2.4} />
        ) : (
          <>
            <span aria-hidden className="text-lg leading-none">+</span>
            {t("Створити")}
            <ChevronDown className="size-4 opacity-80" />
          </>
        )
      }
      panelClassName="w-72"
    >
      {(close) => (
        <>
          {canAnalyze && (
            <MenuLink href="/" onPick={close} icon={<ScanSearch className="size-[18px]" />} hint={<span className="text-xs text-faint">{t("за посиланням")}</span>}>
              {t("Новий аналіз лота")}
            </MenuLink>
          )}
          {canSearch && (
            <MenuLink href="/search" onPick={close} icon={<Search className="size-[18px]" />}>
              {t("Підібрати лоти")}
            </MenuLink>
          )}
          {canClients && (
            <>
              <MenuSeparator />
              <MenuButton
                icon={<UserPlus className="size-[18px]" />}
                onClick={() => {
                  close();
                  if (pathname === "/clients") requestNewClient();
                  else router.push("/clients?new=1");
                }}
              >
                {t("Новий клієнт")}
              </MenuButton>
              <MenuButton
                icon={<MessageSquarePlus className="size-[18px]" />}
                onClick={() => {
                  close();
                  openQuickContact();
                }}
              >
                {t("Відмітити контакт")}
              </MenuButton>
            </>
          )}
        </>
      )}
    </Menu>
  );
}

export function notifyCount(due: DueState) {
  return due.count + due.matches;
}

export function Notifications({ due, onDark }: { due: DueState; onDark?: boolean }) {
  const total = notifyCount(due);
  const label = total > 0 ? t("Сповіщення, нових: {v0}", { v0: total }) : t("Сповіщення");
  return (
    <Menu
      label={label}
      role="dialog"
      buttonClassName={`btn btn-ghost btn-square ${onDark ? "text-white hover:bg-white/10" : "text-muted"}`}
      button={
        <span className="indicator">
          {total > 0 && <span className={`indicator-item badge badge-xs h-4 min-w-4 px-1 font-bold ${due.overdue > 0 ? "badge-error" : "badge-primary"}`}>{total > 99 ? "99+" : total}</span>}
          <Bell className="size-5" />
        </span>
      }
      panelClassName={onDark ? "!fixed !inset-x-3 !top-14 !mt-1 !py-0" : "w-[22rem] !py-0"}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b border-base-300 px-4 py-3">
            <p className="font-display text-[15px] font-bold">{t("Сповіщення")}</p>
            {due.overdue > 0 && <span className="badge badge-soft badge-error badge-sm font-semibold">{t("прострочено: {v0}", { v0: due.overdue })}</span>}
          </div>
          {due.items.length === 0 && due.matches === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted">{t("На сьогодні все зроблено.")}</p>
          ) : (
            <ul className="list max-h-80 overflow-y-auto">
              {due.items.map((i) => {
                const late = i.late;
                return (
                  <li key={`${i.clientId}-${i.nextAt}`}>
                    <Link href={`/clients/${i.clientId}`} onClick={close} className="flex gap-3 border-b border-base-300 px-4 py-3 hover:bg-base-200">
                      <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${late ? "bg-bad" : "bg-accent"}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{i.clientName}</span>
                        <span className="block truncate text-[13px] text-muted">{i.nextStep}</span>
                      </span>
                      <span className={`shrink-0 text-xs ${late ? "font-semibold text-bad" : "text-muted"}`}>{late ? t("прострочено") : fmtTime(i.nextAt, { hour: "2-digit", minute: "2-digit" })}</span>
                    </Link>
                  </li>
                );
              })}
              {due.matches > 0 && (
                <li>
                  <Link href="/today#lots" onClick={close} className="flex gap-3 px-4 py-3 hover:bg-base-200">
                    <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-good" />
                    <span className="text-sm">
                      <span className="font-semibold">{t("Нові лоти під запити: {v0}", { v0: due.matches })}</span>
                      <span className="block text-[13px] text-muted">{t("Підібрано автоматично для ваших клієнтів")}</span>
                    </span>
                  </Link>
                </li>
              )}
            </ul>
          )}
          <Link href="/today" onClick={close} className="btn btn-ghost btn-block rounded-none border-t border-base-300 text-accent-text">
            {t("Усе на сьогодні")}
          </Link>
        </div>
      )}
    </Menu>
  );
}

export function UserMenu({ user, theme, onToggleTheme, onLogout, compact }: { user: Me; theme: "light" | "dark"; onToggleTheme: () => void; onLogout: () => void; compact?: boolean }) {
  const sub = user.role === "superadmin" ? ROLE_LABEL[user.role] : user.companyName;
  return (
    <Menu
      label={t("Мій профіль: {v0}", { v0: user.name })}
      buttonClassName={compact ? "btn btn-ghost btn-square" : "btn btn-ghost h-auto gap-2.5 py-1 pl-1 pr-2 text-left font-normal"}
      button={
        compact ? (
          <Initial name={user.name} className="size-8 bg-chrome2 text-[13px]" />
        ) : (
          <>
            <Initial name={user.name} className="size-9 text-sm" />
            <span className="hidden max-w-44 leading-tight xl:block">
              <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
              <span className="block truncate text-xs text-muted">{sub}</span>
            </span>
            <ChevronDown className="size-4 text-muted" />
          </>
        )
      }
      panelClassName="w-72"
    >
      {(close) => (
        <>
          <MenuHeader>
            <span className="flex items-center gap-3">
              <Initial name={user.name} className="size-10" />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-semibold">{user.name}</span>
                <span className="block truncate text-xs text-muted">{user.email}</span>
                <span className="block truncate text-xs text-muted">{user.role === "superadmin" ? ROLE_LABEL[user.role] : `${user.companyName} · ${ROLE_LABEL[user.role]}`}</span>
              </span>
            </span>
          </MenuHeader>
            <MenuLink href="/me" onPick={close} icon={<UserRound className="size-[18px]" />}>
              {t("Мій профіль і сповіщення")}
            </MenuLink>
            <MenuButton
              icon={theme === "dark" ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
              onClick={() => {
                onToggleTheme();
                close();
              }}
            >
              {theme === "dark" ? t("Світла тема") : t("Темна тема")}
            </MenuButton>
            <MenuSeparator />
            <MenuButton icon={<LogOut className="size-[18px]" />} tone="bad" onClick={onLogout}>
              {t("Вийти")}
            </MenuButton>
        </>
      )}
    </Menu>
  );
}
