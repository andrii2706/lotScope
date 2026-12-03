"use client";

import { CarFront, MessageSquarePlus } from "lucide-react";
import Link from "next/link";
import { AUCTIONS } from "@/lib/shared/auctions";
import { openQuickContact } from "@/lib/client/quickContact";
import { analyzeHref, auctionTime } from "@/lib/shared/lots";
import { fmtInt, t } from "@/lib/shared/i18n";
import { VERDICT, lotTitle } from "@/lib/shared/labels";
import type { StaleClient } from "@/lib/shared/today";
import type { Report } from "@/types/report";
import type { TodayMatch } from "@/types/today";

const BADGE = { good: "badge-success", warn: "badge-warning", bad: "badge-error" } as const;

export function StaleList({ items }: { items: StaleClient[] }) {
  return (
    <section className="card p-5" aria-labelledby="today-stale">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id="today-stale" className="text-lg font-bold">
          {t("Давно без контакту")}
        </h2>
        <Link href="/clients" className="link link-hover text-[13px] font-semibold text-accent-text">
          {t("Усі")}
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="py-2 text-sm text-muted">{t("Усі клієнти на зв'язку. Так тримати.")}</p>
      ) : (
        <ul className="list">
          {items.slice(0, 5).map(({ client, days, never }) => (
            <li key={client.id} className="list-row items-center gap-3 rounded-none border-b border-base-300 px-0 py-2.5 last:border-b-0">
              <span aria-label={t("Без контакту")} className="status status-error" />
              <Link href={`/clients/${client.id}`} className="min-w-0 flex-1 hover:underline">
                <span className="block truncate text-sm font-semibold">{client.name}</span>
                <span className="block truncate text-xs text-bad">{never ? t("контакту ще не було · {v0} дн.", { v0: days }) : t("без контакту {v0} дн.", { v0: days })}</span>
              </Link>
              <button
                type="button"
                onClick={() => openQuickContact(client.id)}
                aria-label={t("Відмітити контакт з {v0}", { v0: client.name })}
                title={t("Відмітити контакт")}
                className="btn btn-ghost btn-square btn-sm text-muted"
              >
                <MessageSquarePlus className="size-[18px]" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function RecentReports({ reports }: { reports: Report[] }) {
  return (
    <section className="card p-5" aria-labelledby="today-reports">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id="today-reports" className="text-lg font-bold">
          {t("Аналізи й звіти")}
        </h2>
        <Link href="/history" className="link link-hover text-[13px] font-semibold text-accent-text">
          {t("Усі")}
        </Link>
      </div>
      {reports.length === 0 ? (
        <p className="py-2 text-sm text-muted">{t("Звітів ще немає.")}</p>
      ) : (
        <ul className="list">
          {reports.map((r) => {
            const verdict = VERDICT[r.analysis.verdict];
            return (
              <li key={r.id} className="border-b border-base-300 last:border-b-0">
                <Link href={`/report/${r.id}`} className="flex items-center gap-3 py-2.5">
                  {r.photos[0] ? (
                    <img src={r.photos[0]} alt="" className="h-9 w-12 shrink-0 rounded-lg object-cover" loading="lazy" />
                  ) : (
                    <span className="grid h-9 w-12 shrink-0 place-items-center rounded-lg bg-base-200 text-faint">
                      <CarFront className="size-4" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold hover:underline">{lotTitle(r.lot)}</span>
                    <span className="block truncate text-xs text-muted">
                      {r.status === "pending" ? t("ШІ аналізує фото…") : r.status === "failed" ? t("Аналіз не вдався") : [r.clientName ? t("для {v0}", { v0: r.clientName }) : "", r.demo ? t("демо") : ""].filter(Boolean).join(" · ") || t("без клієнта")}
                    </span>
                  </span>
                  {r.status === "pending" ? (
                    <span className="loading loading-spinner loading-sm shrink-0 text-primary" aria-label={t("Аналіз триває")} />
                  ) : r.status === "failed" ? null : verdict ? (
                    <span className={`badge badge-soft badge-sm shrink-0 font-semibold ${BADGE[verdict.tone]}`}>{verdict.label}</span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function NewLots({ matches }: { matches: TodayMatch[] }) {
  if (matches.length === 0) return null;
  return (
    <section id="lots" className="card scroll-mt-24 p-5" aria-labelledby="today-lots">
      <h2 id="today-lots" className="text-lg font-bold">
        {t("Нові лоти під запити")}
      </h2>
      <p className="mb-3 text-[13px] text-muted">{t("Підібрано автоматично зранку")}</p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {matches.map((m) => {
          const time = auctionTime(m.lot.auctionDate);
          return (
            <li key={`${m.clientId}-${m.lot.auction}-${m.lot.lotNumber}`}>
              <Link href={`${analyzeHref(m.lot)}&client=${m.clientId}`} className="group block">
                <span className="relative block aspect-[4/3] overflow-hidden rounded-xl bg-base-200">
                  {m.lot.photo && (
                    <img src={m.lot.photo} alt="" className="size-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
                  )}
                  <span className="absolute left-1.5 top-1.5 rounded px-1.5 py-px text-[10px] font-bold text-white" style={{ background: AUCTIONS[m.lot.auction]?.color ?? "#3a4049" }}>
                    {AUCTIONS[m.lot.auction]?.short ?? m.lot.auction}
                  </span>
                </span>
                <span className="mt-1.5 block truncate text-[13px] font-semibold group-hover:underline">
                  {m.lot.year} {m.lot.make} {m.lot.model}
                </span>
                <span className="block truncate text-xs text-muted">
                  {m.clientName} · {time.left || time.date}
                  {m.lot.currentBidUsd ? ` · ${fmtInt(m.lot.currentBidUsd)} $` : ""}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
