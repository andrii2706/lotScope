"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { ReactNode } from "react";
import { Copyright } from "./Copyright";
import { t } from "@/lib/shared/i18n";

export function Sidebar({ nav, collapsed, onToggle }: { nav: ReactNode; collapsed: boolean; onToggle: () => void }) {
  return (
    <aside
      data-theme="dark"
      className={`no-print sticky top-16 hidden h-[calc(100dvh-4rem)] shrink-0 flex-col gap-4 !bg-chrome py-4 lg:flex ${collapsed ? "w-[72px] px-2.5" : "w-[248px] px-3"}`}
    >
      <nav aria-label={t("Основна навігація")} className={`min-h-0 flex-1 ${collapsed ? "overflow-visible" : "overflow-y-auto"}`}>
        {nav}
      </nav>
      <div className="border-t border-chrome-line pt-3">
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? t("Розгорнути меню") : t("Згорнути меню")}
          aria-expanded={!collapsed}
          title={collapsed ? t("Розгорнути меню") : undefined}
          className={`btn btn-ghost btn-block justify-start gap-2.5 font-medium text-chrome-faint hover:text-white ${collapsed ? "justify-center px-0" : "px-3"}`}
        >
          {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
          {!collapsed && t("Згорнути меню")}
        </button>
        {!collapsed && <Copyright className="mt-3 px-3 !text-chrome-faint" />}
      </div>
    </aside>
  );
}
