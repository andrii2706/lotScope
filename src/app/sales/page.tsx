"use client";

import { SourcesCard } from "@/components/stats/SourcesCard";
import { Funnel } from "@/components/stats/Funnel";
import { Download } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BarList } from "@/components/stats/BarList";
import { Button, Notice, PageHeader, Segmented, Select } from "@/components/ui";
import { api } from "@/lib/client/api";
import { usd } from "@/lib/shared/calc";
import { userMessage } from "@/lib/shared/errors";
import { fmtDate, fmtInt, fmtNum, t } from "@/lib/shared/i18n";
import { LOST_REASON_LABEL } from "@/lib/shared/outcome";
import { conversionOf, reasonCounts, salesTotals } from "@/lib/shared/sales";
import { PERIODS, PERIOD_LABEL, toCsv } from "@/lib/shared/stats";
import type { SalesData } from "@/types/sales";
import type { PeriodPreset } from "@/types/team";

function Tile({ label, value, note, tone }: { label: string; value: string; note: string; tone?: "good" | "bad" }) {
  return (
    <div className="card p-4">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${tone === "good" ? "text-good" : tone === "bad" ? "text-bad" : ""}`}>{value}</p>
      <p className="mt-1 text-xs text-muted">{note}</p>
    </div>
  );
}

const day = (v: string) => fmtDate(v, { day: "numeric", month: "short", year: "numeric" });

export default function SalesPage() {
  const [data, setData] = useState<SalesData | null>(null);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState<PeriodPreset>("30d");
  const [team, setTeam] = useState("");
  const [user, setUser] = useState("");
  const [tab, setTab] = useState<"deals" | "lost">("deals");

  useEffect(() => {
    let alive = true;
    const q = new URLSearchParams({ period });
    if (team) q.set("team", team);
    if (user) q.set("user", user);
    api<SalesData>(`/api/sales?${q.toString()}`)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError("");
      })
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, [period, team, user]);

  const totals = useMemo(() => (data ? salesTotals(data.members, data.deals) : null), [data]);
  const reasons = useMemo(() => (data ? reasonCounts(data.lost) : []), [data]);
  const scope = data?.scope ?? "self";

  function exportCsv() {
    if (!data) return;
    const rows: (string | number)[][] = [
      [t("Менеджер"), t("Проаналізовано лотів"), t("Підібрано авто клієнтам"), t("Продано авто"), t("Не продано авто"), t("Клієнтів відмовились"), t("Конверсія, %"), t("Сума угод, $"), t("Клієнтів у роботі")],
      ...data.members.map((m) => [m.name, m.analyzed, m.offered, m.sold, m.notSold, m.lost, conversionOf(m.sold, m.lost) ?? "", m.revenueUsd, m.open]),
    ];
    const blob = new Blob(["﻿" + toCsv(rows)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `lotscope-sales-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div>
      <PageHeader
        title={scope === "self" ? t("Мої продажі") : scope === "team" ? t("Продажі команди") : t("Продажі компанії")}
        description={t("Скільки авто підібрали клієнтам, скільки з них куплено, скільки ні і чому. Дані беруться з карток клієнтів: етапи «Куплено» і «Відмова».")}
        action={
          <Button variant="secondary" onClick={exportCsv} disabled={!data}>
            <Download className="size-4" /> {t("Експорт CSV")}
          </Button>
        }
      />
      {error && (
        <div className="mb-5">
          <Notice tone="bad" title={t("Помилка")}>
            {error}
          </Notice>
        </div>
      )}

      <section className="mb-5 flex flex-wrap items-end gap-3">
        <Segmented<PeriodPreset> className="w-full sm:w-[420px]" label={t("Період")} value={period} onChange={setPeriod} options={PERIODS.map((p) => ({ value: p, label: PERIOD_LABEL[p] }))} />
        {scope === "company" && (data?.teams.length ?? 0) > 0 && (
          <label className="w-full sm:w-56">
            <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Команда")}</span>
            <Select
              value={team}
              onChange={(v) => {
                setTeam(v);
                setUser("");
              }}
              options={[{ value: "", label: t("Усі команди") }, ...(data?.teams ?? []).map((tm) => ({ value: tm.id, label: tm.name }))]}
            />
          </label>
        )}
        {scope !== "self" && (data?.people.length ?? 0) > 1 && (
          <label className="w-full sm:w-56">
            <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Менеджер")}</span>
            <Select value={user} onChange={setUser} options={[{ value: "", label: t("Усі менеджери") }, ...(data?.people ?? []).map((p) => ({ value: p.id, label: p.name }))]} />
          </label>
        )}
      </section>

      {!data || !totals ? (
        <p className="text-sm text-muted">{t("Завантажую…")}</p>
      ) : (
        <>
          <section className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Tile label={t("Підібрано авто клієнтам")} value={fmtInt(totals.offered)} note={t("звітів, прив'язаних до клієнтів · усього аналізів {v0}", { v0: totals.analyzed })} />
            <Tile label={t("Продано авто")} value={fmtInt(totals.sold)} note={totals.carsPerDeal ? t("у середньому {v0} авто на угоду", { v0: fmtNum(totals.carsPerDeal, { maximumFractionDigits: 1 }) }) : t("угоди за період")} tone={totals.sold ? "good" : undefined} />
            <Tile label={t("Не продано авто")} value={fmtInt(totals.notSold)} note={t("запропоновані, але не куплені, у закритих угодах")} />
            <Tile label={t("Клієнтів відмовились")} value={fmtInt(totals.lost)} note={reasons[0] ? t("частіше: {v0}", { v0: LOST_REASON_LABEL[reasons[0][0]] }) : t("відмов за період немає")} tone={totals.lost ? "bad" : undefined} />
            <Tile label={t("Конверсія")} value={totals.conversionPct === null ? "—" : `${totals.conversionPct} %`} note={t("куплено з усіх закритих клієнтів")} />
            <Tile label={t("Сума угод")} value={totals.revenueUsd ? usd(totals.revenueUsd) : "—"} note={totals.daysToDeal === null ? t("ціна під ключ з угод") : t("до угоди в середньому {v0} дн.", { v0: fmtNum(totals.daysToDeal, { maximumFractionDigits: 1 }) })} />
          </section>
          <Funnel
            title={t("Шлях від аналізу до покупки")}
            steps={[
              { label: t("Проаналізовано лотів"), value: totals.analyzed },
              { label: t("Запропоновано клієнтам"), value: totals.offered },
              { label: t("Закрито клієнтів"), value: totals.sold + totals.lost },
              { label: t("Купили авто"), value: totals.sold, tone: "good" },
            ]}
          />

          {scope !== "self" && (
            <section className="card mb-5 overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-muted">
                    <th className="px-4 py-3 font-medium">{t("Менеджер")}</th>
                    <th className="px-3 py-3 text-right font-medium">{t("Аналізів")}</th>
                    <th className="px-3 py-3 text-right font-medium">{t("Підібрано авто")}</th>
                    <th className="px-3 py-3 text-right font-medium">{t("Продано")}</th>
                    <th className="px-3 py-3 text-right font-medium">{t("Не продано авто")}</th>
                    <th className="px-3 py-3 text-right font-medium">{t("Відмов")}</th>
                    <th className="px-3 py-3 text-right font-medium">{t("Конверсія")}</th>
                    <th className="px-3 py-3 text-right font-medium">{t("Сума угод")}</th>
                    <th className="px-3 py-3 text-right font-medium">{t("У роботі")}</th>
                    <th className="px-3 py-3 text-right font-medium">{t("Без контакту 7+ дн.")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.members.map((m) => {
                    const conv = conversionOf(m.sold, m.lost);
                    return (
                      <tr key={m.id} className="border-b border-line last:border-b-0">
                        <td className="px-4 py-3">
                          <button type="button" onClick={() => setUser(user === m.id ? "" : m.id)} className="text-left font-semibold hover:underline">
                            {m.name}
                          </button>
                          {m.teamName && <span className="block text-xs text-muted">{m.teamName}</span>}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{m.analyzed}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{m.offered}</td>
                        <td className={`px-3 py-3 text-right font-semibold tabular-nums ${m.sold ? "text-good" : ""}`}>{m.sold}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{m.notSold}</td>
                        <td className={`px-3 py-3 text-right tabular-nums ${m.lost ? "text-bad" : ""}`}>{m.lost}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{conv === null ? "—" : `${conv} %`}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{m.revenueUsd ? usd(m.revenueUsd) : "—"}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{m.open}</td>
                        <td className={`px-3 py-3 text-right tabular-nums ${m.stale ? "font-semibold text-bad" : ""}`}>{m.stale}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="border-t border-line px-4 py-2 text-xs text-muted">{t("«Підібрано авто» — звіти, прив'язані до клієнтів менеджера за період. «Не продано авто» — запропоновані авто в угодах, закритих за період, які клієнт не купив. «У роботі» й «Без контакту» — на сьогодні.")}</p>
            </section>
          )}

          <SourcesCard rows={data.sources ?? []} />

          <section className="mb-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <div className="card p-5">
              <h2 className="mb-1 font-semibold">{t("Чому не купують")}</h2>
              <p className="mb-4 text-xs text-muted">{t("Причини, які менеджери вказали при відмові")}</p>
              <BarList items={reasons.map(([r, n]) => ({ key: r, label: LOST_REASON_LABEL[r], value: n }))} color="var(--series-2)" empty={t("Відмов за період немає.")} />
            </div>
            <div className="card min-w-0 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
                <div role="tablist" className="flex gap-1 rounded-[10px] bg-panel2 p-1">
                  {(["deals", "lost"] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      role="tab"
                      aria-selected={tab === k}
                      onClick={() => setTab(k)}
                      className={`rounded-[7px] px-3 py-1.5 text-[13px] font-medium ${tab === k ? "bg-surface font-semibold text-ink shadow-[0_1px_2px_rgba(16,24,40,0.08)] ring-1 ring-line" : "text-muted hover:text-ink"}`}
                    >
                      {k === "deals" ? t("Угоди · {v0}", { v0: data.deals.length }) : t("Відмови · {v0}", { v0: data.lost.length })}
                    </button>
                  ))}
                </div>
              </div>
              <div className="overflow-x-auto">
                {tab === "deals" ? (
                  data.deals.length === 0 ? (
                    <p className="px-5 py-6 text-sm text-muted">{t("За період немає угод. Коли клієнт купить авто, поставте етап «Куплено» в його картці й оберіть, яке саме авто.")}</p>
                  ) : (
                    <table className="w-full min-w-[640px] text-sm">
                      <thead>
                        <tr className="border-b border-line text-left text-xs text-muted">
                          <th className="px-5 py-2.5 font-medium">{t("Клієнт")}</th>
                          <th className="px-3 py-2.5 font-medium">{t("Авто")}</th>
                          <th className="px-3 py-2.5 text-right font-medium">{t("Сума")}</th>
                          <th className="px-3 py-2.5 text-right font-medium">{t("Підібрано")}</th>
                          <th className="px-3 py-2.5 font-medium">{t("Дата")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.deals.map((d) => (
                          <tr key={d.clientId} className="border-b border-line last:border-b-0">
                            <td className="px-5 py-2.5">
                              <Link href={`/clients/${d.clientId}`} className="font-semibold hover:underline">
                                {d.clientName}
                              </Link>
                              {scope !== "self" && <span className="block text-xs text-muted">{d.ownerName}</span>}
                            </td>
                            <td className="px-3 py-2.5">
                              {d.reportId ? (
                                <Link href={`/report/${d.reportId}`} className="hover:underline">
                                  {d.car}
                                </Link>
                              ) : (
                                d.car || <span className="text-muted">{t("авто не вказано")}</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">{d.priceUsd ? usd(d.priceUsd) : "—"}</td>
                            <td className="px-3 py-2.5 text-right tabular-nums" title={t("Скільки авто підібрали клієнту")}>
                              {d.offered}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-muted">
                              {day(d.at)}
                              <span className="block text-xs">{t("за {v0} дн.", { v0: d.days })}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )
                ) : data.lost.length === 0 ? (
                  <p className="px-5 py-6 text-sm text-muted">{t("За період немає відмов.")}</p>
                ) : (
                  <table className="w-full min-w-[640px] text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-xs text-muted">
                        <th className="px-5 py-2.5 font-medium">{t("Клієнт")}</th>
                        <th className="px-3 py-2.5 font-medium">{t("Причина")}</th>
                        <th className="px-3 py-2.5 text-right font-medium">{t("Підібрано")}</th>
                        <th className="px-3 py-2.5 text-right font-medium">{t("Контактів")}</th>
                        <th className="px-3 py-2.5 font-medium">{t("Дата")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.lost.map((d) => (
                        <tr key={d.clientId} className="border-b border-line last:border-b-0">
                          <td className="px-5 py-2.5">
                            <Link href={`/clients/${d.clientId}`} className="font-semibold hover:underline">
                              {d.clientName}
                            </Link>
                            {scope !== "self" && <span className="block text-xs text-muted">{d.ownerName}</span>}
                          </td>
                          <td className="px-3 py-2.5">
                            {LOST_REASON_LABEL[d.reason]}
                            {d.note && <span className="block text-xs text-muted">{d.note}</span>}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{d.offered}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{d.contacts}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-muted">
                            {day(d.at)}
                            <span className="block text-xs">{t("за {v0} дн.", { v0: d.days })}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
