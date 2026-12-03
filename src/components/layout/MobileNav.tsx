"use client";

import { Search, X } from "lucide-react";
import type { ReactNode } from "react";
import { setPaletteOpen } from "@/lib/client/palette";
import type { DueState } from "@/lib/client/due";
import { t } from "@/lib/shared/i18n";
import { allows } from "@/lib/shared/roles";
import type { Me } from "@/types/auth";
import type { NavItem } from "@/types/ui";
import { Copyright } from "./Copyright";
import { Logo } from "./Logo";
import { Initial, Notifications, useSection } from "./TopBar";

export function MobileNav({ open, onToggle, nav, items, account, user, due }: { open: boolean; onToggle: () => void; nav: ReactNode; items: NavItem[]; account: ReactNode; user: Me | null; due: DueState }) {
  const section = useSection(items);
  return (
    <>
      <header data-theme="dark" className="no-print navbar sticky top-0 z-40 min-h-14 gap-1 !bg-chrome py-0 pl-3 pr-1.5 text-white lg:hidden">
        <Logo onDark compact href={user && allows(user.role, "clients") ? "/today" : "/"} />
        <span className="ml-2 min-w-0 flex-1 truncate font-display text-[17px] font-bold">{section?.label ?? "LotScope"}</span>
        <button type="button" onClick={() => setPaletteOpen(true)} aria-label={t("Пошук")} className="btn btn-ghost btn-square">
          <Search className="size-5" />
        </button>
        {user && allows(user.role, "clients") && <Notifications due={due} onDark />}
        <button
          type="button"
          onClick={onToggle}
          aria-label={open ? t("Закрити меню") : t("Відкрити меню")}
          aria-expanded={open}
          className="btn btn-ghost btn-square"
        >
          {open ? <X className="size-5" /> : user ? <Initial name={user.name} className="size-8 bg-chrome2 text-[13px]" /> : <span className="size-8 rounded-full bg-chrome2" />}
        </button>
      </header>
      {open && (
        <div className="no-print fixed inset-x-0 bottom-0 top-14 z-40 flex flex-col gap-6 overflow-y-auto bg-base-100 px-3 py-5 lg:hidden">
          <nav aria-label={t("Основна навігація")}>{nav}</nav>
          <div className="mt-auto border-t border-base-300 px-1 pt-4">
            {account}
            <Copyright className="mt-3 px-1" />
          </div>
        </div>
      )}
    </>
  );
}
