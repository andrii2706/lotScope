"use client";

import { Clock, FileSearch } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { SharedReportView } from "@/components/report/SharedReportView";
import { PageLoader } from "@/components/ui/Loader";
import { langOf, setLang, t } from "@/lib/shared/i18n";
import type { GuestReportState } from "@/types/guest";
import type { PublicReport } from "@/types/report";

type State = { status: "loading" } | { status: "error"; message: string } | { status: "waiting"; state: GuestReportState } | { status: "ready"; report: PublicReport };

const POLL_MS = 4000;
const POLL_MAX = 45;

function Card({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <main className="app-bg grid min-h-screen place-items-center px-4">
      <div className="card max-w-md p-8 text-center">
        <span className="mx-auto mb-4 grid size-12 place-items-center rounded-xl bg-panel2 text-muted">{icon}</span>
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-muted">{text}</p>
      </div>
    </main>
  );
}

export default function GuestReportPage() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () =>
      fetch(`/api/public/guest/${encodeURIComponent(token)}`, { cache: "no-store" })
        .then(async (r) => {
          const data = (await r.json().catch(() => null)) as { report?: PublicReport | null; state?: GuestReportState } | null;
          if (!alive) return;
          if (data?.report) {
            setLang(langOf(data.report.company.market));
            document.title = `${data.report.title} · LotScope`;
            setState({ status: "ready", report: data.report });
          } else if (data?.state) {
            setState({ status: "waiting", state: data.state });
            if (!data.state.expired && !data.state.failed && tries++ < POLL_MAX) timer = setTimeout(load, POLL_MS);
          } else setState({ status: "error", message: t("Звіт не знайдено. Перевірте посилання з Telegram.") });
        })
        .catch(() => alive && setState({ status: "error", message: t("Не вдалося відкрити звіт. Перевірте інтернет і оновіть сторінку.") }));
    void load();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [token]);

  if (state.status === "loading") return <main className="app-bg min-h-screen"><PageLoader label={t("Завантажую звіт…")} /></main>;
  if (state.status === "error") return <Card icon={<FileSearch className="size-6" />} title={t("Звіт недоступний")} text={state.message} />;
  if (state.status === "waiting") {
    if (state.state.expired) return <Card icon={<FileSearch className="size-6" />} title={t("Посилання застаріло")} text={t("Повний звіт був доступний 30 днів. Надішліть лот боту ще раз, щоб отримати нову оцінку.")} />;
    if (state.state.failed && state.state.paid) return <Card icon={<FileSearch className="size-6" />} title={t("Звіт не вдалося зробити")} text={t("Ми повернемо оплату протягом кількох робочих днів. Деталі — у повідомленні в Telegram.")} />;
    return (
      <Card
        icon={<Clock className="size-6" />}
        title={state.state.paid ? t("Готуємо повний звіт") : t("Чекаємо підтвердження оплати")}
        text={state.state.paid ? t("Аналіз фото займає до 2 хвилин. Сторінка оновиться сама, а посилання прийде в Telegram.") : t("Зазвичай це до хвилини. Сторінка оновиться сама, а посилання прийде в Telegram.")}
      />
    );
  }
  return <SharedReportView report={state.report} />;
}
