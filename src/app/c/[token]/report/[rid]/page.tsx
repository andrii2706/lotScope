"use client";

import { ArrowLeft, FileSearch } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SharedReportView } from "@/components/report/SharedReportView";
import { PageLoader } from "@/components/ui/Loader";
import { responseMessage, userMessage } from "@/lib/shared/errors";
import { langOf, setLang, t } from "@/lib/shared/i18n";
import type { PublicReport } from "@/types/report";

type State = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; report: PublicReport };

export default function PortalReportPage() {
  const { token, rid } = useParams<{ token: string; rid: string }>();
  const [state, setState] = useState<State>({ status: "loading" });
  const home = `/c/${encodeURIComponent(token)}`;

  useEffect(() => {
    let alive = true;
    const url = `/api/public/portal/${encodeURIComponent(token)}/report/${encodeURIComponent(rid)}`;
    fetch(url, { cache: "no-store" })
      .then(async (r) => {
        const data = (await r.json().catch(() => null)) as { report?: PublicReport; error?: string } | null;
        if (!alive) return;
        if (r.ok && data?.report) {
          setLang(langOf(data.report.company.market));
          document.title = `${data.report.title} · ${data.report.company.name || "LotScope"}`;
          setState({ status: "ready", report: data.report });
        } else setState({ status: "error", message: responseMessage(url, r.status, data, t("Звіт недоступний")) });
      })
      .catch((e: unknown) => alive && setState({ status: "error", message: userMessage(e, t("Не вдалося відкрити звіт. Перевірте інтернет і оновіть сторінку.")) }));
    return () => {
      alive = false;
    };
  }, [token, rid]);

  const back = (
    <Link href={home} className="no-print mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
      <ArrowLeft className="size-4" /> {t("До кабінету")}
    </Link>
  );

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
          <div className="mt-4">{back}</div>
        </div>
      </main>
    );
  }
  return <SharedReportView report={state.report} back={back} />;
}
