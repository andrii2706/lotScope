"use client";

import { Crosshair, Download } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Loader, Notice } from "@/components/ui";
import { api } from "@/lib/client/api";
import { BENCHMARK_MIN, BENCHMARK_MIN_COMPANIES, pctText } from "@/lib/shared/accuracy";
import { responseMessage, userMessage } from "@/lib/shared/errors";
import { fmtInt, t } from "@/lib/shared/i18n";
import type { BenchmarkOverview } from "@/types/accuracy";

const URL_CSV = "/api/admin/accuracy?format=csv";

export function AccuracyBenchmark() {
  const [data, setData] = useState<BenchmarkOverview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api<BenchmarkOverview>("/api/admin/accuracy")
      .then((d) => alive && setData(d))
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, []);

  async function download() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(URL_CSV, { cache: "no-store" });
      if (!res.ok) {
        const body: unknown = await res.json().catch(() => null);
        setError(responseMessage(URL_CSV, res.status, body));
        return;
      }
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `lotscope-accuracy-benchmark-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card max-w-2xl p-5">
      <h2 className="flex items-center gap-2 font-display text-base font-bold">
        <Crosshair className="size-4 text-muted" aria-hidden /> {t("Бенчмарк точності")}
      </h2>
      <p className="mt-1 text-sm text-muted">{t("Загальна точність оцінок лише тих компаній, що погодились ділитися знеособленими даними в налаштуваннях.")}</p>
      {error && (
        <div className="mt-3">
          <Notice tone="bad" title={t("Помилка")}>
            {error}
          </Notice>
        </div>
      )}
      {!data ? (
        !error && <Loader size="sm" />
      ) : (
        <>
          <p className="mt-3 text-sm">{t("Погодились {v0} з {v1} компаній · звітів із фактом: {v2}", { v0: fmtInt(data.agreed), v1: fmtInt(data.companies), v2: fmtInt(data.reports) })}</p>
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-panel2 px-3.5 py-3">
              <dt className="text-xs font-medium text-muted">{t("Медіанна похибка ШІ")}</dt>
              <dd className="mt-0.5 font-display text-xl font-extrabold">{pctText(data.ai.medianAbsPct)}</dd>
            </div>
            <div className="rounded-xl bg-panel2 px-3.5 py-3">
              <dt className="text-xs font-medium text-muted">{t("У межах ±25 %")}</dt>
              <dd className="mt-0.5 font-display text-xl font-extrabold">{pctText(data.ai.within25Pct)}</dd>
            </div>
            <div className="rounded-xl bg-panel2 px-3.5 py-3">
              <dt className="text-xs font-medium text-muted">{t("У межах ±40 %")}</dt>
              <dd className="mt-0.5 font-display text-xl font-extrabold">{pctText(data.ai.within40Pct)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-muted">{t("У файлі лише підсумки за місяцем, ринком, маркою й типом пошкодження. Групи, де менше {v0} звітів або менше {v1} компаній, у файл не потрапляють.", { v0: fmtInt(BENCHMARK_MIN), v1: fmtInt(BENCHMARK_MIN_COMPANIES) })}</p>
          <Button variant="secondary" className="mt-4" onClick={download} disabled={busy || data.reports === 0}>
            {busy ? <span className="loading loading-ring loading-sm" /> : <Download className="size-4" />} {t("Експорт знеособлених даних")}
          </Button>
        </>
      )}
    </section>
  );
}
