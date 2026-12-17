"use client";

import { CircleCheck, Clock, Target } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, NumberInput } from "@/components/ui";
import { accuracyRow, actualDueDays } from "@/lib/shared/accuracy";
import { currencySign, money, type Money } from "@/lib/shared/calc";
import { updateReport } from "@/lib/client/store";
import { fmtDate, t } from "@/lib/shared/i18n";
import type { Report } from "@/types/report";

const pct = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Math.round(n))} %`;

export function ActualRepairCard({ report, money: m }: { report: Report; money: Money }) {
  const saved = report.actualRepair ?? null;
  const [value, setValue] = useState(saved ? Math.round(saved.usd * m.rate) : 0);
  const [note, setNote] = useState(saved?.note ?? "");
  const [editing, setEditing] = useState(!saved);
  const row = accuracyRow(report);
  const dueDays = saved ? null : actualDueDays(report);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (window.location.hash === "#actual") ref.current?.scrollIntoView({ block: "start" });
  }, []);

  const save = () => {
    const usd = value / m.rate;
    updateReport(report.id, { actualRepair: usd > 0 ? { usd: Math.round(usd), note: note.trim().slice(0, 300), at: new Date().toISOString(), by: "" } : null });
    setEditing(false);
  };

  return (
    <section ref={ref} id="actual" className="card mt-5 scroll-mt-24 p-5 sm:p-6">
      {dueDays !== null && (
        <p className="mb-4 flex items-start gap-2.5 rounded-xl bg-warn-bg px-3.5 py-3 text-sm">
          <Clock className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
          <span>
            <strong>{t("Авто куплено {v0} дн. тому.", { v0: dueDays })}</strong> {t("Внесіть, скільки ремонт коштував насправді.")}
          </span>
        </p>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Target className="size-4 text-muted" /> {t("Фактичний ремонт")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            {t("Коли авто відремонтують, внесіть реальну вартість. Так видно, наскільки точно оцінюють ШІ та експерт.")}
          </p>
        </div>
        {saved && !editing && (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            {t("Змінити")}
          </Button>
        )}
      </div>
      {editing ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)_auto] sm:items-end">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium">{t("Скільки коштував ремонт")}</span>
            <NumberInput value={value} onChange={setValue} suffix={currencySign(m)} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium">{t("Що увійшло (необов'язково)")}</span>
            <input className="input w-full" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder={t("Деталі, фарбування, роботи")} />
          </label>
          <Button onClick={save} disabled={value <= 0 && !saved}>
            <CircleCheck className="size-4" /> {t("Зберегти")}
          </Button>
        </div>
      ) : (
        saved &&
        row && (
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-panel2 px-3.5 py-3">
              <dt className="text-xs font-medium text-muted">{t("Фактично")}</dt>
              <dd className="mt-0.5 text-base font-semibold">{money(saved.usd, m)}</dd>
              <dd className="text-xs text-faint">{[saved.note, saved.at ? fmtDate(saved.at, { day: "numeric", month: "short" }) : ""].filter(Boolean).join(" · ")}</dd>
            </div>
            <div className="rounded-xl bg-panel2 px-3.5 py-3">
              <dt className="text-xs font-medium text-muted">{t("ШІ помилився на")}</dt>
              <dd className={`mt-0.5 text-base font-semibold ${Math.abs(row.aiErrorPct) <= 15 ? "text-good" : Math.abs(row.aiErrorPct) <= 35 ? "text-warn" : "text-bad"}`}>{pct(row.aiErrorPct)}</dd>
              <dd className="text-xs text-faint">{row.aiInRange ? t("факт у межах вилки") : t("факт поза вилкою")}</dd>
            </div>
            <div className="rounded-xl bg-panel2 px-3.5 py-3">
              <dt className="text-xs font-medium text-muted">{t("Експерт помилився на")}</dt>
              <dd className="mt-0.5 text-base font-semibold">{row.expertErrorPct === null ? "—" : pct(row.expertErrorPct)}</dd>
              <dd className="text-xs text-faint">{row.expertErrorPct === null ? t("без оцінки експерта") : t("від середини його вилки")}</dd>
            </div>
          </dl>
        )
      )}
    </section>
  );
}
