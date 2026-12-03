"use client";

import { Bell, LogOut, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { ROLE_LABEL } from "@/lib/shared/roles";
import type { Me } from "@/types/auth";
import { t } from "@/lib/shared/i18n";

export function UserBlock({ user, theme, onToggleTheme, onLogout }: { user: Me; theme: "light" | "dark"; onToggleTheme: () => void; onLogout: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <Link href="/me" title={t("Мій профіль і сповіщення")} className="btn btn-ghost h-auto justify-start gap-2.5 px-2 py-1.5 text-left font-normal">
        <span aria-hidden className="avatar avatar-placeholder shrink-0">
          <span className="flex size-8 items-center justify-center rounded-full bg-neutral font-display text-[13px] font-bold text-secondary">
            {user.name.trim().charAt(0).toUpperCase()}
          </span>
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[13px] font-semibold">{user.name}</span>
          <span className="block truncate text-xs text-faint">
            {user.role === "superadmin" ? ROLE_LABEL[user.role] : `${user.companyName} · ${ROLE_LABEL[user.role]}`}
          </span>
        </span>
        <Bell className="size-4 shrink-0 text-faint" />
      </Link>
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? t("Увімкнути світлу тему") : t("Увімкнути темну тему")}
          title={theme === "dark" ? t("Світла тема") : t("Темна тема")}
          className="btn btn-square border-base-300 bg-base-100 text-muted"
        >
          {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="btn flex-1 border-base-300 bg-base-100 font-medium text-muted hover:border-error/30 hover:bg-error/10 hover:text-error"
        >
          <LogOut className="size-4" /> {t("Вийти")}
        </button>
      </div>
    </div>
  );
}

export function UserBlockSkeleton() {
  return (
    <div aria-hidden className="flex items-center gap-2.5 px-1">
      <span className="skeleton size-8 rounded-full" />
      <span className="flex-1 space-y-1.5">
        <span className="skeleton block h-3 w-24 rounded" />
        <span className="skeleton block h-2.5 w-32 rounded" />
      </span>
    </div>
  );
}
