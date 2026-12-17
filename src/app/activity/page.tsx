"use client";

import { useCostSettings } from "@/lib/client/rates";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp, Download, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AuditList } from "@/components/admin/AuditList";
import { LineChart } from "@/components/stats/LineChart";
import { BarList } from "@/components/stats/BarList";
import { GoalsPanel } from "@/components/stats/GoalsPanel";
import { AccuracyPanel } from "@/components/stats/AccuracyPanel";
import { stamp, VERDICT, TONE_TEXT, formatDate, lotTitle } from "@/lib/shared/labels";
import { Button, Notice, PageHeader, Segmented, Select, PageLoader } from "@/components/ui";
import { api } from "@/lib/client/api";
import { calculate, moneyRange } from "@/lib/shared/calc";
import { ROLE_LABEL } from "@/lib/shared/roles";
import { useHydrated, useReports } from "@/lib/client/store";
import { useCan, useMe } from "@/lib/client/me";
import { userMessage } from "@/lib/shared/errors";
import { METRIC_LABEL, PERIODS, PERIOD_LABEL, SIGNAL_LABEL, conversionPct, deltaPct, emptyMetrics, signalsFor, toCsv } from "@/lib/shared/stats";
import { CLIENT_STATUSES, STATUS_LABEL } from "@/lib/shared/clients";
import type { ActivityData, MemberStats, MetricKey, PeriodPreset } from "@/types/team";
import { fmtDate, fmtInt, fmtNum, t } from "@/lib/shared/i18n";

type SortKey = "name" | MetricKey | "conversion" | "openClients" | "overdue" | "stale";

const TILES: MetricKey[] = ["analyses", "saved", "pdfs", "clientsNew", "contacts", "bought"];
const TABLE: MetricKey[] = ["analyses", "saved", "pdfs", "clientsNew", "contacts", "bought"];

function Delta({ cur, prev }: { cur: number; prev: number }) {
  const d = deltaPct(cur, prev);
  if (d === null) return <span className="text-xs text-muted">{t("нове")}</span>;
  if (d === 0) return <span className="text-xs text-muted">{t("без змін")}</span>;
  const up = d > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${up ? "text-good" : "text-bad"}`}>
      {up ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
      {up ? "+" : ""}
      {d}%
    </span>
  );
}

function sum(members: MemberStats[], key: "cur" | "prev"): Record<MetricKey, number> {
  const out = emptyMetrics();
  for (const m of members) for (const k of Object.keys(out) as MetricKey[]) out[k] += m[key][k];
  return out;
}

export default function ActivityPage() {
  const [data, setData] = useState<ActivityData | null>(null);
  const [error, setError] = useState("");
  const [user, setUser] = useState("");
  const [period, setPeriod] = useState<PeriodPreset>("30d");
  const [team, setTeam] = useState("");
  const [reload, setReload] = useState(0);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "analyses", desc: true });
  const hydrated = useHydrated();
  const reports = useReports();
  const settings = useCostSettings();
  const me = useMe();
  const canAccuracy = useCan("accuracy");
  const myId = me.status === "ready" ? (me.user?.id ?? "") : "";

  useEffect(() => {
    let alive = true;
    const q = new URLSearchParams({ period });
    if (user) q.set("user", user);
    if (team) q.set("team", team);
    api<ActivityData>(`/api/activity?${q.toString()}`)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError("");
      })
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, [user, period, team, reload]);

  const scope = data?.scope ?? "self";
  const people = useMemo(() => (data?.members ?? []).filter((m) => m.role !== "admin" && (scope !== "team" || m.id !== myId)), [data, scope, myId]);
  const focus = scope === "self" ? (data?.members ?? []) : user ? people.filter((m) => m.id === user) : people;
  const cur = sum(focus, "cur");
  const prev = sum(focus, "prev");
  const focusName = user ? people.find((m) => m.id === user)?.name : "";

  const sorted = useMemo(() => {
    const val = (m: MemberStats): number | string => {
      if (sort.key === "name") return m.name.toLowerCase();
      if (sort.key === "conversion") return conversionPct(m.cur.bought, m.cur.clientsNew) ?? -1;
      if (sort.key === "openClients") return m.openClients;
      if (sort.key === "overdue") return m.overdue;
      if (sort.key === "stale") return m.stale;
      return m.cur[sort.key];
    };
    return [...people].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      const c = typeof x === "string" ? x.localeCompare(String(y)) : x - (y as number);
      return sort.desc ? -c : c;
    });
  }, [people, sort]);

  const teamRows = useMemo(() => {
    if (scope !== "company" || team || !data?.teams.length) return [];
    return [...data.teams, { id: "", name: t("Без команди") }]
      .map((tm) => {
        const members = people.filter((m) => (m.teamId ?? "") === tm.id);
        return { id: tm.id, name: tm.name, size: members.length, cur: sum(members, "cur"), prev: sum(members, "prev"), overdue: members.reduce((a, m) => a + m.overdue, 0) };
      })
      .filter((r) => r.size > 0);
  }, [scope, team, data, people]);

  const label = (key: string) => {
    const d = new Date(`${key}T00:00:00Z`);
    if (data?.period.bucket === "month") return fmtDate(d, { month: "short", year: "2-digit", timeZone: "UTC" });
    return fmtDate(d, { day: "2-digit", month: "2-digit", timeZone: "UTC" });
  };
  const labels = data?.series.map((p) => p.bucket) ?? [];
  const line = (keys: MetricKey[]) => keys.map((k) => ({ key: k, label: METRIC_LABEL[k], values: data?.series.map((p) => p.values[k]) ?? [] }));

  function exportCsv() {
    if (!data) return;
    const head = [t("Людина"), t("Роль"), t("Команда"), ...TABLE.map((k) => METRIC_LABEL[k]), t("Конверсія, %"), t("Клієнти в роботі"), t("Прострочені кроки"), t("Остання дія")];
    const rows = sorted.map((m) => [
      m.name,
      ROLE_LABEL[m.role],
      m.teamName ?? "",
      ...TABLE.map((k) => m.cur[k]),
      conversionPct(m.cur.bought, m.cur.clientsNew) ?? "",
      m.openClients,
      m.overdue,
      m.lastSeen ? stamp(m.lastSeen) : "",
    ]);
    const blob = new Blob([`﻿${toCsv([head, ...rows])}`], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `lotscope-${data.period.preset}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const th = (key: SortKey, text: string) => (
    <th key={key} className="px-3 py-3">
      <button
        type="button"
        onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== "name" }))}
        className={`inline-flex items-center gap-1 uppercase tracking-wider ${sort.key === key ? "text-ink" : ""}`}
        aria-sort={sort.key === key ? (sort.desc ? "descending" : "ascending") : undefined}
      >
        {text}
        {sort.key === key && (sort.desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
      </button>
    </th>
  );

  const visibleReports = (user ? reports.filter((r) => r.authorId === user) : reports).slice(0, 60);
  const title = scope === "self" ? t("Моя ефективність") : scope === "team" ? t("Ефективність моєї команди") : t("Ефективність компанії");

  return (
    <div>
      <PageHeader
        title={title}
        description={
          scope === "self"
            ? t("Ваші аналізи, звіти, клієнти й покупки за період і порівняння з попереднім.")
            : t("Історія роботи працівників за період: підбір, клієнти, покупки. Порівняння з попереднім періодом і сигнали, на що звернути увагу.")
        }
        action={
          scope !== "self" && (
            <Button variant="secondary" onClick={exportCsv} disabled={!data}>
              <Download className="size-4" /> {t("Експорт CSV")}
            </Button>
          )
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
        {scope !== "self" && (
          <label className="w-full sm:w-60">
            <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Працівник")}</span>
            <Select value={user} onChange={setUser} options={[{ value: "", label: t("Усі працівники") }, ...people.map((m) => ({ value: m.id, label: m.name }))]} />
          </label>
        )}
      </section>

      <section className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {TILES.map((k) => (
          <div key={k} className="card p-4">
            <p className="text-[13px] font-medium text-muted">{METRIC_LABEL[k]}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{fmtInt(cur[k])}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
              <Delta cur={cur[k]} prev={prev[k]} />
              <span>
                {t("було")} {fmtInt(prev[k])}
              </span>
            </p>
          </div>
        ))}
      </section>

      {(!data || !hydrated) && <PageLoader />}
      {data && <GoalsPanel data={data} people={scope === "self" ? data.members : focus} onChanged={() => setReload((n) => n + 1)} />}

      <section className="mb-5 grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <LineChart title={`${t("Підбір")}${focusName ? ` · ${focusName}` : ""}`} labels={labels} series={line(["analyses", "saved", "pdfs"])} formatLabel={label} />
        </div>
        <div className="card p-5">
          <LineChart title={`${t("Робота з клієнтами")}${focusName ? ` · ${focusName}` : ""}`} labels={labels} series={line(["clientsNew", "contacts", "bought"])} formatLabel={label} />
        </div>
      </section>

      <section className="mb-6 grid items-start gap-5 lg:grid-cols-[1fr_1.4fr]">
        <div className="card p-5">
          <h2 className="mb-1 font-semibold">{t("Клієнти за статусами")}</h2>
          <p className="mb-4 text-xs text-muted">
            {t("Конверсія за період")}: <span className="font-semibold text-ink">{conversionPct(cur.bought, cur.clientsNew) === null ? "—" : `${conversionPct(cur.bought, cur.clientsNew)}%`}</span>{" "}
            {t("(покупки / нові клієнти)")}
          </p>
          <BarList empty={t("Клієнтів ще немає.")} items={CLIENT_STATUSES.map((s) => ({ key: s, label: STATUS_LABEL[s], value: data?.funnel[s] ?? 0 }))} />
          <Link href="/clients" className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-accent-text hover:underline">
            {t("Усі клієнти")} <ArrowRight className="size-4" />
          </Link>
        </div>
        {scope !== "self" ? (
          <div className="card p-5">
            <h2 className="mb-4 font-semibold">{t("Рейтинг за аналізами")}</h2>
            <BarList
              empty={t("За цей період ще немає аналізів.")}
              color="var(--series-2)"
              items={[...people].sort((a, b) => b.cur.analyses - a.cur.analyses).slice(0, 8).map((m) => ({ key: m.id, label: m.name, value: m.cur.analyses, hint: `${fmtInt(m.cur.saved)} ${t("збер.")}` }))}
            />
          </div>
        ) : (
          <div className="card p-5">
            <h2 className="mb-4 font-semibold">{t("Мої показники")}</h2>
            {data?.members[0] && (
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-muted">{t("Клієнти в роботі")}</dt>
                  <dd className="text-xl font-bold">{fmtInt(data.members[0].openClients)}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("Прострочені кроки")}</dt>
                  <dd className={`text-xl font-bold ${data.members[0].overdue ? "text-bad" : ""}`}>{fmtInt(data.members[0].overdue)}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("Без контакту 7+ днів")}</dt>
                  <dd className={`text-xl font-bold ${data.members[0].stale ? "text-bad" : ""}`}>{fmtInt(data.members[0].stale)}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("Середній шлях до покупки")}</dt>
                  <dd className="text-xl font-bold">{data.members[0].avgDaysToBuy === null ? "—" : t("{v0} дн.", { v0: fmtNum(data.members[0].avgDaysToBuy, { maximumFractionDigits: 1 }) })}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("Остання дія")}</dt>
                  <dd className="text-sm font-semibold">{stamp(data.members[0].lastSeen)}</dd>
                </div>
              </dl>
            )}
          </div>
        )}
      </section>

      {teamRows.length > 0 && (
        <section className="card mb-6 overflow-x-auto">
          <h2 className="px-4 pt-4 font-semibold">{t("Команди")}</h2>
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
                <th className="px-4 py-3">{t("Команда")}</th>
                <th className="px-3 py-3">{t("Людей")}</th>
                {TABLE.map((k) => (
                  <th key={k} className="px-3 py-3">
                    {METRIC_LABEL[k]}
                  </th>
                ))}
                <th className="px-3 py-3">{t("Прострочено")}</th>
              </tr>
            </thead>
            <tbody>
              {teamRows.map((r) => (
                <tr key={r.id || "none"} className="border-b border-line last:border-b-0">
                  <td className="px-4 py-3 font-bold">
                    {r.id ? (
                      <button type="button" className="text-left hover:underline" onClick={() => setTeam(r.id)}>
                        {r.name}
                      </button>
                    ) : (
                      r.name
                    )}
                  </td>
                  <td className="px-3 py-3 tabular-nums">{r.size}</td>
                  {TABLE.map((k) => (
                    <td key={k} className="px-3 py-3 tabular-nums">
                      <span className="font-semibold">{fmtInt(r.cur[k])}</span> <Delta cur={r.cur[k]} prev={r.prev[k]} />
                    </td>
                  ))}
                  <td className={`px-3 py-3 tabular-nums ${r.overdue ? "font-bold text-bad" : ""}`}>{r.overdue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {scope !== "self" && (
        <section className="card mb-6 overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th className="min-w-48 px-4 py-3">
                  <button type="button" onClick={() => setSort((s) => ({ key: "name", desc: s.key === "name" ? !s.desc : false }))} className="uppercase tracking-wider">
                    {t("Людина")}
                  </button>
                </th>
                {TABLE.map((k) => th(k, METRIC_LABEL[k]))}
                {th("conversion", t("Конверсія"))}
                {th("openClients", t("В роботі"))}
                {th("overdue", t("Прострочено"))}
                {th("stale", t("Без контакту 7+ дн."))}
                <th className="px-3 py-3 uppercase tracking-wider">{t("Остання дія")}</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((m) => {
                const signals = signalsFor(m);
                const conv = conversionPct(m.cur.bought, m.cur.clientsNew);
                return (
                  <tr key={m.id} className={`border-b border-line align-top last:border-b-0 ${user === m.id ? "bg-panel2" : ""}`}>
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => setUser(user === m.id ? "" : m.id)} className="text-left">
                        <span className={`block font-bold ${m.active ? "" : "text-muted line-through"}`}>{m.name}</span>
                        <span className="text-xs text-muted">
                          {ROLE_LABEL[m.role]}
                          {m.teamName ? ` · ${m.teamName}` : ""}
                        </span>
                      </button>
                      {signals.length > 0 && (
                        <span className="mt-1.5 flex flex-col gap-1">
                          {signals.map((s) => (
                            <span key={s} className="inline-flex w-fit items-center gap-1 rounded-full bg-warn-bg px-2 py-0.5 text-[11px] font-semibold text-warn">
                              <TriangleAlert className="size-3" /> {SIGNAL_LABEL[s]}
                            </span>
                          ))}
                        </span>
                      )}
                    </td>
                    {TABLE.map((k) => (
                      <td key={k} className="px-3 py-3 tabular-nums">
                        <span className={k === "analyses" || k === "bought" ? "font-bold" : ""}>{fmtInt(m.cur[k])}</span>
                        <span className="block">
                          <Delta cur={m.cur[k]} prev={m.prev[k]} />
                        </span>
                      </td>
                    ))}
                    <td className="px-3 py-3 tabular-nums">{conv === null ? "—" : `${conv}%`}</td>
                    <td className="px-3 py-3 tabular-nums">{m.openClients}</td>
                    <td className={`px-3 py-3 tabular-nums ${m.overdue ? "font-bold text-bad" : ""}`}>{m.overdue}</td>
                    <td className={`px-3 py-3 tabular-nums ${m.stale ? "font-bold text-bad" : ""}`}>{m.stale}</td>
                    <td className="px-3 py-3 text-muted">{stamp(m.lastSeen)}</td>
                  </tr>
                );
              })}
              {data && people.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-4 py-6 text-center text-muted">
                    {t("У команді ще немає менеджерів. Запросіть їх на сторінці «Команда».")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <p className="border-t border-line px-4 py-2 text-xs text-muted">{t("Показники за вибраний період, під числом — зміна до попереднього такого ж періоду. Натисніть на ім'я, щоб побачити графіки, звіти й події однієї людини.")}</p>
        </section>
      )}

      {hydrated && <AccuracyPanel compact={canAccuracy} reports={user ? reports.filter((r) => r.authorId === user) : reports} />}

      <h2 className="mb-3 text-lg font-semibold">{user ? t("Звіти вибраної людини") : scope === "self" ? t("Мої звіти") : t("Звіти")}</h2>
      {!hydrated ? (
        null
      ) : visibleReports.length === 0 ? (
        <p className="mb-6 text-sm text-muted">{t("Звітів немає.")}</p>
      ) : (
        <div className="card mb-6 overflow-hidden">
          <ul>
            {visibleReports.map((r) => {
              const cost = calculate(r.lot, settings, r.overrides, { min: r.analysis.repairMinUsd, max: r.analysis.repairMaxUsd });
              const verdict = VERDICT[r.analysis.verdict] ?? VERDICT.caution;
              return (
                <li key={r.id}>
                  <Link href={`/report/${r.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-4 py-3 hover:bg-panel2 sm:px-5">
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">{lotTitle(r.lot)}</span>
                      <span className="text-xs text-muted">
                        {formatDate(r.createdAt)} · {r.authorName ?? "—"}
                        {r.clientName ? ` · ${t("для")} ${r.clientName}` : ""}
                      </span>
                    </span>
                    <span className={`text-xs font-semibold ${TONE_TEXT[verdict.tone]}`}>{verdict.label}</span>
                    <span className="text-sm font-semibold tabular-nums">{moneyRange(cost.totalMinUsd, cost.totalMaxUsd, cost)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <h2 className="mb-3 text-lg font-semibold">{t("Журнал подій")}</h2>
      <div className="card overflow-hidden">{data && <AuditList entries={data.log} />}</div>
    </div>
  );
}
