"use client";

import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { NavBadge } from "@/types/ui";
import { ConfirmHost } from "@/components/ui/ConfirmDialog";
import { ToastHost } from "@/components/ui/Toast";
import { QuickContactHost } from "@/components/clients/QuickContact";
import { OutcomeHost } from "@/components/clients/OutcomeDialog";
import { ClientFormHost } from "@/components/clients/ClientFormDialog";
import { MessageHost } from "@/components/clients/MessageComposer";
import { useJobWatcher } from "@/lib/client/jobs";
import { useDue } from "@/lib/client/due";
import { usePwaBoot } from "@/lib/client/pwa";
import { Notice, PageLoader } from "@/components/ui";
import { NAV, isBarePath, isPublicPath } from "@/config/navigation";
import { refreshMe, useMe } from "@/lib/client/me";
import { bootLang, useLang } from "@/lib/client/lang";
import { t } from "@/lib/shared/i18n";
import { saveSettings, useSettings } from "@/lib/client/store";
import { useResolvedTheme } from "@/lib/client/theme";
import { accentInk, accentText } from "@/lib/shared/color";
import { allows, homeFor, routePermission } from "@/lib/shared/roles";
import { AuthLayout } from "./AuthLayout";
import { MobileNav } from "./MobileNav";
import { BottomNav } from "./BottomNav";
import { CommandPalette } from "./CommandPalette";
import { NavList } from "./NavList";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { BillingBanner } from "@/components/billing/BillingBanner";
import { UserBlock, UserBlockSkeleton } from "./UserBlock";
import { setLocalPref, useLocalPref } from "@/lib/client/localPref";

const RETRY_MS = 5000;

export function AppShell({ children }: { children: ReactNode }) {
  const settings = useSettings();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const theme = useResolvedTheme(settings.theme);
  const me = useMe();
  const lang = useLang();
  const pub = isPublicPath(pathname);
  const bare = isBarePath(pathname) || pub;
  const loading = me.status === "loading";
  const user = me.status === "ready" ? me.user : null;
  const failed = me.status === "ready" && !user && Boolean(me.dbError);
  const signedOut = me.status === "ready" && !user && !me.dbError;
  const nav = user ? NAV.filter((n) => allows(user.role, n.permission)) : [];
  const required = routePermission(pathname);
  const forbidden = Boolean(user && !bare && required && !allows(user.role, required));
  const expiresAt = user ? Date.parse(user.sessionExpiresAt) : 0;
  useJobWatcher(pub ? null : (user?.id ?? null));
  usePwaBoot();
  const due = useDue(Boolean(user && !pub && allows(user.role, "clients")));
  const collapsed = useLocalPref("lotscope.navCollapsed", "0") === "1";
  const stepBadge = {
    count: due.count,
    tone: due.overdue > 0 ? ("bad" as const) : ("info" as const),
    label: due.overdue > 0 ? t("Прострочених кроків: {v0}", { v0: due.overdue }) : t("Кроків на сьогодні: {v0}", { v0: due.count }),
  };
  const badges: Record<string, NavBadge> = { [nav.some((n) => n.href === "/today") ? "/today" : "/clients"]: stepBadge };

  useEffect(() => {
    bootLang();
  }, []);

  useEffect(() => {
    if (user && forbidden) router.replace(homeFor(user.role));
  }, [user, forbidden, router]);

  useEffect(() => {
    if (!bare && signedOut) window.location.replace(new URL(`/login?error=session&next=${encodeURIComponent(pathname)}`, window.location.origin).href);
  }, [bare, signedOut, pathname]);

  useEffect(() => {
    if (!failed) return;
    const timer = setTimeout(() => void refreshMe(), RETRY_MS);
    return () => clearTimeout(timer);
  }, [failed, me]);

  useEffect(() => {
    if (!expiresAt) return;
    const timer = setInterval(() => {
      if (Date.now() >= expiresAt) window.location.replace(new URL("/login?error=session", window.location.origin).href);
    }, 15_000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  const style = {
    "--accent": settings.accentColor,
    "--accent-ink": accentInk(settings.accentColor),
    "--accent-text": accentText(settings.accentColor, theme),
    "--accent-text-print": accentText(settings.accentColor, "light"),
    "--color-primary": settings.accentColor,
    "--color-primary-content": accentInk(settings.accentColor),
  } as CSSProperties;

  if (pub) return <Fragment key={lang}>{children}</Fragment>;
  if (bare) return <AuthLayout style={style}><Fragment key={lang}>{children}</Fragment></AuthLayout>;

  const bottomNav = Boolean(user) && pathname !== "/" && !menuOpen;
  const toggleTheme = () => saveSettings({ ...settings, theme: theme === "dark" ? "light" : "dark" });
  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    await refreshMe();
    window.location.replace(new URL("/login", window.location.origin).href);
  };
  const account = user ? <UserBlock user={user} theme={theme} onToggleTheme={toggleTheme} onLogout={logout} /> : <UserBlockSkeleton />;

  return (
    <div style={style} className="app-bg min-h-screen print:block print:min-h-0">
      <TopBar user={user} nav={nav} due={due} collapsed={collapsed} theme={theme} onToggleTheme={toggleTheme} onLogout={logout} />
      <MobileNav
        open={menuOpen}
        onToggle={() => setMenuOpen((v) => !v)}
        nav={<NavList items={nav} pathname={pathname} loading={!user} onPick={() => setMenuOpen(false)} badges={badges} />}
        items={nav}
        account={account}
        user={user}
        due={due}
      />
      <div className="lg:flex print:block">
        <Sidebar
          nav={<NavList items={nav} pathname={pathname} loading={!user} badges={badges} dark collapsed={collapsed} />}
          collapsed={collapsed}
          onToggle={() => setLocalPref("lotscope.navCollapsed", collapsed ? "0" : "1")}
        />
        <main className={`min-w-0 flex-1 px-4 pt-5 sm:px-6 lg:px-10 lg:pb-16 lg:pt-8 print:p-0 ${bottomNav ? "pb-28" : "pb-16"}`}>
          <div className="mx-auto max-w-[1280px]">
            {failed ? (
              <Notice tone="warn" title={t("Не вдалося завантажити дані")}>
                {me.status === "ready" && me.dbError ? t(me.dbError) : ""} {t("Повторюю спробу автоматично.")}
              </Notice>
            ) : user?.suspended ? (
              <div className="card mx-auto max-w-lg p-8 text-center">
                <h1 className="text-xl font-bold">{t("Доступ призупинено")}</h1>
                <p className="mt-2 text-sm text-muted">
                  {t("Доступ вашої компанії до LotScope тимчасово вимкнено.")}{user.suspendedReason ? ` ${user.suspendedReason}` : ""} {t("Зверніться до адміністратора сервісу.")}
                </p>
              </div>
            ) : loading ? (
              <PageLoader />
            ) : forbidden || signedOut ? null : (
              <Fragment key={lang}>
                {!pathname.startsWith("/billing") && <BillingBanner enabled={Boolean(user && allows(user.role, "billing"))} />}
                {children}
              </Fragment>
            )}
          </div>
        </main>
      </div>
      <ConfirmHost />
      <ToastHost />
      {user && allows(user.role, "clients") && <QuickContactHost />}
      {user && allows(user.role, "clients") && <OutcomeHost />}
      {user && allows(user.role, "clients") && <ClientFormHost />}
      {user && allows(user.role, "clients") && <MessageHost />}
      {user && <CommandPalette nav={nav} canClients={allows(user.role, "clients")} />}
      {bottomNav && user && <BottomNav nav={nav} pathname={pathname} badges={badges} user={user} onMenu={() => setMenuOpen(true)} />}
    </div>
  );
}
