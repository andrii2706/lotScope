"use client";

import Link from "next/link";
import { ArrowLeft, Plus, RefreshCw, Trash2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, confirmDialog } from "@/components/ui";
import { deleteReport, refreshReports } from "@/lib/client/store";
import { responseMessage } from "@/lib/shared/errors";
import { lotTitle } from "@/lib/shared/labels";
import { lotDescription } from "@/lib/shared/lotText";
import { t } from "@/lib/shared/i18n";
import type { Report } from "@/types/report";

export function PendingReport({ report }: { report: Report }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const failed = report.status === "failed";

  async function retry() {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/analyze/jobs/${report.id}`, { method: "POST" }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { error?: string } | null;
    if (!res || !res.ok) setError(responseMessage(`/api/analyze/jobs/${report.id}`, res?.status ?? 0, data, t("Не вдалося запустити аналіз. Спробуйте ще раз.")));
    await refreshReports();
    setBusy(false);
  }

  return (
    <div>
      <Link href="/history" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-ink">
        <ArrowLeft className="size-4" /> {t("Усі звіти")}
      </Link>
      <h1 className="mb-1 mt-3 text-2xl font-bold tracking-[-0.02em] sm:text-[28px]">{lotTitle(report.lot)}</h1>
      <p className="mb-6 text-sm text-muted">{lotDescription(report.lot).slice(0, 2).join(" ")}</p>
      <section className={`card mb-6 flex flex-wrap items-start gap-4 p-5 sm:p-6 ${failed ? "border-bad/30" : ""}`}>
        <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${failed ? "bg-bad-bg text-bad" : "bg-panel2 text-accent-text"}`}>
          {failed ? <TriangleAlert className="size-6" /> : <span aria-hidden className="loading loading-ring loading-md" />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">{failed ? t("Аналіз не вдався") : t("ШІ аналізує фото")}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {failed
              ? t(report.error || "Аналіз не вдався. Спробуйте ще раз.")
              : t("Зазвичай це займає до хвилини. Можете відкрити інший лот чи клієнта: аналіз триває на сервері, а коли звіт буде готовий, з'явиться сповіщення.")}
          </p>
          {error && <p className="mt-2 text-sm font-bold text-bad">{error}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {failed && (
              <Button onClick={() => void retry()} disabled={busy}>
                <RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} /> {t("Повторити аналіз")}
              </Button>
            )}
            <Link href="/" className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-line2 bg-surface px-4 text-sm font-semibold hover:bg-panel2">
              <Plus className="size-4" /> {t("Новий аналіз")}
            </Link>
            {failed && (
              <Button
                variant="danger"
                onClick={async () => {
                  if (!(await confirmDialog({ title: t("Видалити звіт?"), message: t("Фото й дані лота буде видалено."), confirmLabel: t("Видалити"), tone: "danger" }))) return;
                  deleteReport(report.id);
                  router.replace("/history");
                }}
              >
                <Trash2 className="size-4" /> {t("Видалити")}
              </Button>
            )}
          </div>
        </div>
      </section>
      {report.photos.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {report.photos.slice(0, 10).map((src, i) => (
            <img key={i} src={src} alt="" className={`aspect-[4/3] w-full rounded-lg object-cover ${failed ? "" : "animate-pulse"}`} />
          ))}
        </div>
      )}
    </div>
  );
}
