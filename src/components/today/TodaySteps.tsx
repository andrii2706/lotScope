"use client";

import { ArrowRight, Phone, Send } from "lucide-react";
import { openMessage } from "@/lib/client/message";
import Link from "next/link";
import { useState } from "react";
import { toast } from "@/components/ui";
import { setNextDone } from "@/lib/client/clients";
import { STATUS_LABEL, contactLinks } from "@/lib/shared/clients";
import { userMessage } from "@/lib/shared/errors";
import { fmtTime, t } from "@/lib/shared/i18n";
import { stepTiming } from "@/lib/shared/today";
import type { ClientStatus, ClientSummary } from "@/types/clients";
import type { TodayStep } from "@/types/today";

export function TodaySteps({ steps, now, funnel, clients }: { steps: TodayStep[]; now: number; funnel: { status: ClientStatus; count: number }[]; clients: ClientSummary[] }) {
  const [done, setDone] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const visible = steps.filter((s) => !done.includes(s.eventId));

  const complete = async (s: TodayStep) => {
    setBusy(s.eventId);
    try {
      await setNextDone(s.clientId, s.eventId, true);
      setDone((d) => [...d, s.eventId]);
      toast({ title: t("Крок виконано: {v0}", { v0: s.clientName }), tone: "good" }, 2500);
    } catch (e) {
      toast({ title: t("Не вдалося позначити крок"), body: userMessage(e), tone: "bad" });
    }
    setBusy("");
  };

  return (
    <section className="card min-w-0 overflow-hidden" aria-labelledby="today-steps">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 px-5 py-4">
        <h2 id="today-steps" className="text-lg font-bold">
          {t("Що зробити сьогодні")}
        </h2>
        <span className="text-[13px] text-muted">{t("спершу прострочене")}</span>
      </header>
      {visible.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="font-semibold">{t("На сьогодні кроків немає")}</p>
          <p className="mt-1 text-sm text-muted">{t("Запишіть наступний крок після розмови з клієнтом, і він з'явиться тут.")}</p>
          <Link href="/clients" className="btn btn-ghost btn-sm mt-3 text-accent-text">
            {t("Перейти до клієнтів")}
          </Link>
        </div>
      ) : (
        <ul className="list">
          {visible.map((s) => {
            const when = stepTiming(s.nextAt, now);
            const links = contactLinks(s);
            const call = links.find((l) => l.kind === "phone");
            const full = clients.find((c) => c.id === s.clientId);
            return (
              <li key={s.eventId} className="list-row items-center gap-3 rounded-none border-b border-base-300 px-4 py-3.5 last:border-b-0 sm:gap-4 sm:px-5">
                <input
                  type="checkbox"
                  className="checkbox checkbox-success"
                  checked={false}
                  onChange={() => void complete(s)}
                  disabled={busy === s.eventId}
                  aria-label={t("Позначити виконаним: {v0}", { v0: s.nextStep })}
                  title={t("Виконано")}
                />
                <Link href={`/clients/${s.clientId}`} className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold hover:underline">
                    {s.clientName}
                    {s.car && <span className="font-normal text-muted"> · {s.car}</span>}
                  </span>
                  <span className="block truncate text-sm text-muted">{s.nextStep}</span>
                </Link>
                <span className={`badge badge-soft badge-sm hidden shrink-0 font-semibold sm:inline-flex ${when.late ? "badge-error" : "badge-warning"}`}>
                  {when.late ? (when.days > 0 ? t("прострочено {v0} дн.", { v0: when.days }) : t("прострочено")) : fmtTime(s.nextAt, { hour: "2-digit", minute: "2-digit" })}
                </span>
                <span className="flex shrink-0 gap-1.5">
                  {call && (
                    <a href={call.href} aria-label={t("Подзвонити: {v0}", { v0: s.clientName })} className="btn btn-square btn-sm border-base-300 bg-base-100 text-muted hover:text-primary">
                      <Phone className="size-4" />
                    </a>
                  )}
                  {full && (
                    <button type="button" onClick={() => openMessage(full)} aria-label={t("Написати клієнту {v0}", { v0: s.clientName })} title={t("Написати повідомлення")} className="btn btn-square btn-sm border-base-300 bg-base-100 text-muted hover:text-primary">
                      <Send className="size-4" />
                    </button>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2 border-t border-base-300 bg-base-200/60 px-5 py-3.5">
        <span className="text-[13px] text-muted">{t("Воронка зараз:")}</span>
        {funnel.map((f) => (
          <Link key={f.status} href="/clients" className={`badge badge-sm font-semibold ${f.status === "bidding" ? "badge-soft badge-warning" : "border-base-300 bg-base-100"} ${f.count === 0 ? "opacity-60" : ""}`}>
            {STATUS_LABEL[f.status]} {f.count}
          </Link>
        ))}
        <Link href="/clients" className="link link-hover ml-auto inline-flex items-center gap-1 text-sm font-semibold text-accent-text">
          {t("Усі клієнти")} <ArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  );
}
