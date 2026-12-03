"use client";

import { useEffect } from "react";
import { refreshReports, useReports } from "./store.ts";
import { toast } from "./toast.ts";
import { t } from "../shared/i18n.ts";
import { lotTitle } from "../shared/labels.ts";

const POLL_MS = 4000;

export function useJobWatcher(userId: string | null) {
  const reports = useReports();
  const pending = reports.filter((r) => r.status === "pending" && r.authorId === userId && r.saved !== false);
  const key = pending.map((r) => r.id).join(",");
  const names = JSON.stringify(pending.map((r) => [r.id, lotTitle(r.lot)]));

  useEffect(() => {
    if (!key) return;
    const titles = new Map<string, string>(JSON.parse(names) as [string, string][]);
    let alive = true;
    const tick = async () => {
      const res = await fetch(`/api/analyze/jobs?ids=${encodeURIComponent(key)}`, { cache: "no-store" }).catch(() => null);
      const data = (await res?.json().catch(() => null)) as { jobs?: { reportId: string; status: string; error: string }[] } | null;
      if (!alive || !data?.jobs) return;
      const finished = data.jobs.filter((j) => j.status === "done" || j.status === "failed");
      if (!finished.length) return;
      await refreshReports();
      for (const j of finished) {
        const title = titles.get(j.reportId) ?? "";
        if (j.status === "done") toast({ title: t("Звіт готовий"), body: title, href: `/report/${j.reportId}`, tone: "good" });
        else toast({ title: t("Аналіз не вдався"), body: t(j.error) || title, href: `/report/${j.reportId}`, tone: "bad" }, 12000);
      }
    };
    const timer = setInterval(() => void tick(), POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [key, names]);
}
