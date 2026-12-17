"use client";

import { FileSearch } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SharedReportView } from "@/components/report/SharedReportView";
import { PageLoader } from "@/components/ui/Loader";
import { langOf, setLang, t } from "@/lib/shared/i18n";
import type { PublicReport } from "@/types/report";

export default function SharedReportPage() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<{ status: "loading" } | { status: "error"; message: string } | { status: "ready"; report: PublicReport }>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    const counted = (() => {
      try {
        const key = `lotscope.seen.${token}`;
        if (sessionStorage.getItem(key)) return true;
        sessionStorage.setItem(key, "1");
      } catch {}
      return false;
    })();
    fetch(`/api/public/report/${encodeURIComponent(token)}${counted ? "" : "?view=1"}`, { cache: "no-store" })
      .then(async (r) => {
        const data = (await r.json().catch(() => null)) as { report?: PublicReport; error?: string } | null;
        if (!alive) return;
        if (r.ok && data?.report) {
          setLang(langOf(data.report.company.market));
          document.title = `${data.report.title} · ${data.report.company.name || "LotScope"}`;
          setState({ status: "ready", report: data.report });
        } else setState({ status: "error", message: data?.error ?? t("Посилання більше не діє. Попросіть менеджера надіслати нове.") });
      })
      .catch(() => alive && setState({ status: "error", message: t("Не вдалося відкрити звіт. Перевірте інтернет і оновіть сторінку.") }));
    return () => {
      alive = false;
    };
  }, [token]);

  if (state.status === "loading") return <main className="app-bg min-h-screen"><PageLoader label={t("Завантажую звіт…")} /></main>;
  if (state.status === "error") {
    return (
      <main className="app-bg grid min-h-screen place-items-center px-4">
        <div className="card max-w-md p-8 text-center">
          <span className="mx-auto mb-4 grid size-12 place-items-center rounded-xl bg-panel2 text-muted">
            <FileSearch className="size-6" />
          </span>
          <h1 className="text-xl font-semibold">{t("Звіт недоступний")}</h1>
          <p className="mt-2 text-sm text-muted">{state.message}</p>
        </div>
      </main>
    );
  }

  return <SharedReportView report={state.report} />;
}
