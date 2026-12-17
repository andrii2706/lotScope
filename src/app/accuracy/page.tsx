"use client";

import { Download } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AwaitingCard } from "@/components/accuracy/AwaitingCard";
import { DamageCard } from "@/components/accuracy/DamageCard";
import { MakeTable } from "@/components/accuracy/MakeTable";
import { ReportsTable } from "@/components/accuracy/ReportsTable";
import { VersusCard } from "@/components/accuracy/VersusCard";
import { Button, Notice, PageHeader, PageLoader, Segmented, Select } from "@/components/ui";
import { StatTile } from "@/components/ui/StatTile";
import { ACCURACY_PERIOD_LABEL } from "@/config/accuracy";
import { api } from "@/lib/client/api";
import { useCostSettings } from "@/lib/client/rates";
import { ACCURACY_PERIODS, accuracyCsvRows, pctText } from "@/lib/shared/accuracy";
import { moneyOf } from "@/lib/shared/calc";
import { userMessage } from "@/lib/shared/errors";
import { fmtInt, t } from "@/lib/shared/i18n";
import { toCsv } from "@/lib/shared/stats";
import type { AccuracyData, AccuracyPeriod } from "@/types/accuracy";

export default function AccuracyPage() {
  const [data, setData] = useState<AccuracyData | null>(null);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState<AccuracyPeriod>("12m");
  const [team, setTeam] = useState("");
  const settings = useCostSettings();
  const m = useMemo(() => moneyOf(settings), [settings]);

  useEffect(() => {
    let alive = true;
    const q = new URLSearchParams({ period });
    if (team) q.set("team", team);
    api<AccuracyData>(`/api/accuracy?${q.toString()}`)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError("");
      })
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, [period, team]);

  function exportCsv() {
    if (!data) return;
    const blob = new Blob(["\ufeff" + toCsv(accuracyCsvRows(data.report.rows))], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `lotscope-accuracy-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const r = data?.report;
  const delta = r && r.ai.medianAbsPct !== null && r.prevMedianAbsPct !== null ? Math.round(r.ai.medianAbsPct - r.prevMedianAbsPct) : null;
  const count = r?.ai.count ?? 0;
  const within = (pct: number | null) => (pct === null ? 0 : Math.round((pct / 100) * count));

  return (
    <div>
      <PageHeader
        title={t("Точність оцінок")}
        description={t("Наскільки оцінка ремонту в звітах збігається з фактичною вартістю. Рахуємо за звітами, де внесено фактичний ремонт.")}
        action={
          <Button variant="secondary" onClick={exportCsv} disabled={!data || !count}>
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
        <Segmented<AccuracyPeriod> className="w-full sm:w-[360px]" label={t("Період")} value={period} onChange={setPeriod} options={ACCURACY_PERIODS.map((p) => ({ value: p, label: ACCURACY_PERIOD_LABEL[p] }))} />
        {data?.scope === "company" && data.teams.length > 0 && (
          <label className="w-full sm:w-56">
            <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Команда")}</span>
            <Select value={team} onChange={setTeam} options={[{ value: "", label: t("Уся компанія") }, ...data.teams.map((tm) => ({ value: tm.id, label: tm.name }))]} />
          </label>
        )}
      </section>

      {!data || !r ? (
        <PageLoader />
      ) : (
        <div className="space-y-5">
          <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatTile label={t("Медіанна похибка ШІ")} value={pctText(r.ai.medianAbsPct)}>
              {delta === null ? t("половина оцінок помиляється менше") : delta === 0 ? t("як у попередньому періоді") : delta < 0 ? t("краще на {v0} п.п., ніж у попередньому періоді", { v0: -delta }) : t("гірше на {v0} п.п., ніж у попередньому періоді", { v0: delta })}
            </StatTile>
            <StatTile label={t("Факт у межах ±25 %")} value={pctText(r.ai.within25Pct)}>
              {t("{v0} з {v1} звітів", { v0: fmtInt(within(r.ai.within25Pct)), v1: fmtInt(count) })}
            </StatTile>
            <StatTile label={t("Факт у межах ±40 %")} value={pctText(r.ai.within40Pct)}>
              {t("{v0} з {v1} звітів", { v0: fmtInt(within(r.ai.within40Pct)), v1: fmtInt(count) })}
            </StatTile>
            <StatTile label={t("Звітів із фактом")} value={fmtInt(count)}>
              {data.awaiting.length ? t("ще {v0} куплених авто чекають факту", { v0: fmtInt(data.awaiting.length) }) : t("у вилці ШІ: {v0}", { v0: pctText(r.inRangePct) })}
            </StatTile>
          </section>

          {data.demo && (
            <Notice tone="warn" title={t("Демо-дані")}>
              {t("У компанії ще немає справжніх звітів із фактичною вартістю, тому сторінка показує демо-звіти. Це приклад, а не ваша точність.")}
            </Notice>
          )}

          {count === 0 && (
            <Notice tone="info" title={t("Поки немає даних")}>
              {t("Коли авто відремонтують, внесіть фактичну вартість у звіті (блок «Фактичний ремонт»). Тут з'явиться, наскільки точно оцінюють ШІ та експерт.")}
            </Notice>
          )}

          <AwaitingCard items={data.awaiting} />

          {count > 0 && (
            <>
              <div className="grid gap-5 xl:grid-cols-2">
                <VersusCard versus={r.versus} />
                <DamageCard groups={r.byDamage} />
              </div>
              <MakeTable groups={r.byMake} />
              <ReportsTable rows={r.rows} money={m} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
