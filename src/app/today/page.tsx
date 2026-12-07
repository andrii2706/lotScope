"use client";

import { ArrowRight, MessageSquarePlus, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Notice, Loader } from "@/components/ui";
import { TodaySteps } from "@/components/today/TodaySteps";
import { NewLots, RecentReports, StaleList } from "@/components/today/TodaySide";
import { getToday } from "@/lib/client/clients";
import { useCan, useMe } from "@/lib/client/me";
import { openQuickContact, useQuickContactSaved } from "@/lib/client/quickContact";
import { useMessagesSent } from "@/lib/client/message";
import { useReports } from "@/lib/client/store";
import { STALE_DAYS } from "@/lib/shared/clients";
import { userMessage } from "@/lib/shared/errors";
import { fmtDate, fmtInt, t } from "@/lib/shared/i18n";
import { firstName, funnelCounts, goalShare, greeting, staleClients } from "@/lib/shared/today";
import type { TodayData } from "@/types/today";

function Tile({ label, value, children, tone }: { label: string; value: React.ReactNode; children?: React.ReactNode; tone?: "bad" }) {
  return (
    <div className="card">
      <div className="stat gap-1 px-4 py-4 sm:px-5">
        <p className="stat-title whitespace-normal text-[13px] font-medium text-muted">{label}</p>
        <p className="stat-value font-display text-[28px] font-extrabold leading-tight">{value}</p>
        <div className={`stat-desc whitespace-normal text-xs ${tone === "bad" ? "font-semibold text-error" : "text-muted"}`}>{children}</div>
      </div>
    </div>
  );
}

export default function TodayPage() {
  const me = useMe();
  const user = me.status === "ready" ? me.user : null;
  const canAnalyze = useCan("analyze");
  const reports = useReports();
  const saved = useQuickContactSaved();
  const sent = useMessagesSent();
  const [data, setData] = useState<TodayData | null>(null);
  const [error, setError] = useState("");
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let alive = true;
    getToday()
      .then((d) => alive && setData(d))
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, [saved, sent]);

  const stale = useMemo(() => staleClients(data?.clients ?? [], now), [data, now]);
  const funnel = useMemo(() => funnelCounts(data?.clients ?? []), [data]);
  const mine = useMemo(() => reports.filter((r) => !user || !r.authorId || r.authorId === user.id).slice(0, 4), [reports, user]);
  const pending = reports.filter((r) => r.status === "pending").length;
  const steps = data?.steps ?? [];
  const late = steps.filter((s) => Date.parse(s.nextAt) < now).length;
  const goals = data?.goals;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted first-letter:uppercase">{fmtDate(now, { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="mt-1 font-display text-[26px] font-extrabold leading-tight sm:text-[32px]">
            {greeting(new Date(now).getHours())}
            {user ? `, ${firstName(user.name)}` : ""}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => openQuickContact()} className="btn border-base-300 bg-base-100 font-semibold hover:bg-base-200">
            <MessageSquarePlus className="size-4" /> {t("Відмітити контакт")}
          </button>
          {canAnalyze && (
            <Link href="/" className="btn btn-primary font-semibold">
              <Plus className="size-4" /> {t("Новий аналіз")}
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-5">
          <Notice tone="bad" title={t("Не вдалося завантажити")}>
            {error}
          </Notice>
        </div>
      )}

      <section aria-label={t("Коротко")} className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Tile label={t("Кроки на сьогодні")} value={data ? steps.length : "—"} tone={late > 0 ? "bad" : undefined}>
          {late > 0 ? t("прострочено: {v0}", { v0: late }) : t("усе вчасно")}
        </Tile>
        <Tile label={t("Без контакту {v0}+ днів", { v0: STALE_DAYS })} value={data ? stale.length : "—"} tone={stale.length > 0 ? "bad" : undefined}>
          {stale.length > 0 ? t("клієнти можуть охолонути") : t("усі на зв'язку")}
        </Tile>
        <Tile label={t("Аналізи в роботі")} value={pending}>
          {pending > 0 ? t("повідомимо, щойно будуть готові") : t("нічого не чекає")}
        </Tile>
        {goals && goals.goals.deals > 0 ? (
          <Tile
            label={t("План місяця: угоди")}
            value={
              <>
                {goals.done.deals} <span className="text-lg text-muted">/ {goals.goals.deals}</span>
              </>
            }
          >
            <progress className="progress progress-primary mt-1 h-1.5 w-full" value={Math.round(goalShare(goals.done.deals, goals.goals.deals) * 100)} max={100} aria-label={t("План місяця: угоди")} />
          </Tile>
        ) : (
          <Tile label={t("Угоди цього місяця")} value={goals ? fmtInt(goals.done.deals) : "—"}>
            <Link href="/sales" className="inline-flex items-center gap-1 font-semibold text-accent-text hover:underline">
              {t("Продажі")} <ArrowRight className="size-4" />
            </Link>
          </Tile>
        )}
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        {data ? <TodaySteps steps={steps} now={now} funnel={funnel} clients={data.clients} /> : <div className="card"><Loader /></div>}
        <div className="flex min-w-0 flex-col gap-5">
          <StaleList items={stale} />
          <RecentReports reports={mine} />
        </div>
        {data && data.matches.length > 0 && (
          <div className="xl:col-span-2">
            <NewLots matches={data.matches} />
          </div>
        )}
      </div>
    </div>
  );
}
