"use client";

import { CheckCircle2, Circle, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { useCan } from "@/lib/client/me";
import { setLocalPref, useLocalPref } from "@/lib/client/localPref";
import { useReports, useSettings } from "@/lib/client/store";
import { t } from "@/lib/shared/i18n";

const KEY = "lotscope.onboarding.hidden";

export function Onboarding() {
  const reports = useReports();
  const settings = useSettings();
  const canSettings = useCan("settings");
  const canClients = useCan("clients");
  const canAnalyze = useCan("analyze");
  const hidden = useLocalPref(KEY, "0") === "1";
  const [clients, setClients] = useState<number | null>(null);
  const [notify, setNotify] = useState<boolean | null>(null);

  useEffect(() => {
    if (hidden) return;
    if (canClients) void api<{ clients: unknown[] }>("/api/clients").then((d) => setClients(d.clients.length)).catch(() => setClients(0));
    void api<{ telegram: { linked: boolean }; push: { devices: number } }>("/api/me/prefs")
      .then((d) => setNotify(d.telegram.linked || d.push.devices > 0))
      .catch(() => setNotify(false));
  }, [canClients, hidden]);

  const real = reports.filter((r) => !r.demo);
  const steps = [
    canSettings && { done: Boolean(settings.companyName.trim()), label: t("Додайте назву, логотип і тарифи компанії"), href: "/settings" },
    canAnalyze && { done: real.length > 0, label: t("Проаналізуйте перший лот"), href: "/" },
    canClients && { done: (clients ?? 0) > 0, label: t("Додайте клієнта і його запит"), href: "/clients" },
    canAnalyze && { done: reports.some((r) => r.share), label: t("Надішліть клієнту посилання на звіт"), href: "/history" },
    { done: Boolean(notify), label: t("Підключіть Telegram або сповіщення"), href: "/me" },
  ].filter((s): s is { done: boolean; label: string; href: string } => Boolean(s));
  const left = steps.filter((s) => !s.done).length;

  if (hidden || (clients === null && canClients) || notify === null || left === 0) return null;
  return (
    <section className="card mb-5 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{t("Перші кроки в LotScope")}</h2>
          <p className="text-sm text-muted">{t("Виконано {v0} з {v1}", { v0: steps.length - left, v1: steps.length })}</p>
        </div>
        <button
          type="button"
          aria-label={t("Сховати перші кроки")}
          onClick={() => setLocalPref(KEY, "1")}
          className="rounded-lg p-1.5 text-muted hover:bg-panel2 hover:text-ink"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="mt-3 h-1.5 rounded-full bg-line">
        <div className="h-full rounded-full bg-accent" style={{ width: `${((steps.length - left) / steps.length) * 100}%` }} />
      </div>
      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {steps.map((s) => (
          <li key={s.label}>
            <Link href={s.href} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-panel2 ${s.done ? "text-muted line-through" : "font-semibold"}`}>
              {s.done ? <CheckCircle2 className="size-4 shrink-0 text-good" /> : <Circle className="size-4 shrink-0 text-faint" />}
              {s.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
