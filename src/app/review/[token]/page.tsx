"use client";

import { CircleCheck, FileSearch, Maximize2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import { Lightbox } from "@/components/ui/Lightbox";
import { PageLoader } from "@/components/ui/Loader";
import { ExternalReviewForm } from "@/components/review/ExternalReviewForm";
import { ApprovalBadge } from "@/components/report/ApprovalBadge";
import { moneyRange } from "@/lib/shared/calc";
import { accentInk, accentText } from "@/lib/shared/color";
import { langOf, setLang, t } from "@/lib/shared/i18n";
import { LEVEL, VERDICT } from "@/lib/shared/labels";
import { damagesText, engineText, mileageText } from "@/lib/shared/lotText";
import type { PublicReview } from "@/types/report";

type State = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: PublicReview };

export default function ExternalReviewPage() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<State>({ status: "loading" });
  const [zoom, setZoom] = useState<number | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch(`/api/public/review/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (r) => {
        const body = (await r.json().catch(() => null)) as { review?: PublicReview; error?: string } | null;
        if (!alive) return;
        if (r.ok && body?.review) {
          setLang(langOf(body.review.company.market));
          document.title = `${body.review.title} · ${body.review.company.name || "LotScope"}`;
          setState({ status: "ready", data: body.review });
        } else setState({ status: "error", message: body?.error ? t(body.error) : t("Посилання більше не діє. Попросіть менеджера надіслати нове.") });
      })
      .catch(() => alive && setState({ status: "error", message: t("Не вдалося відкрити звіт. Перевірте інтернет і оновіть сторінку.") }));
    return () => {
      alive = false;
    };
  }, [token, version]);

  if (state.status === "loading") return <main className="app-bg min-h-screen"><PageLoader label={t("Завантажую звіт…")} /></main>;
  if (state.status === "error") return <Message title={t("Звіт недоступний")} text={state.message} />;

  const d = state.data;
  if (d.state === "expired") return <Message title={t("Термін дії посилання минув")} text={t("Попросіть менеджера компанії «{v0}» надіслати нове посилання.", { v0: d.company.name })} />;

  const style = { "--accent": d.company.accent, "--accent-ink": accentInk(d.company.accent), "--accent-text": accentText(d.company.accent, "light") } as CSSProperties;
  const a = d.analysis;
  const m = { currency: d.currency, rate: d.rate };
  const verdict = VERDICT[a.verdict] ?? VERDICT.caution;
  const facts = [
    [t("Пробіг"), mileageText(d.lot)],
    [t("Двигун"), engineText(d.lot)],
    [t("Пошкодження"), damagesText(d.lot)],
    ["VIN", d.lot.vin],
  ].filter(([, v]) => v);

  return (
    <div style={style} className="app-bg min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[1080px] items-center gap-3 px-4 py-4 sm:px-6">
          {d.company.logo ? (
            <img src={d.company.logo} alt="" className="h-10 w-auto max-w-36 object-contain" />
          ) : (
            <span className="grid size-10 place-items-center rounded-xl bg-accent text-lg font-bold text-accent-ink">{(d.company.name.trim().charAt(0) || "L").toUpperCase()}</span>
          )}
          <div className="min-w-0">
            <p className="truncate font-semibold">{d.company.name || "LotScope"}</p>
            {d.company.contact && <p className="truncate text-sm text-muted">{d.company.contact}</p>}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1080px] px-4 pb-16 pt-6 sm:px-6">
        <p className="text-sm text-muted">{t("Запит на погодження оцінки")}{d.requester ? ` · ${t("надіслав {v0}", { v0: d.requester })}` : ""}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-[-0.02em] sm:text-[28px]">{d.title}</h1>
        {d.state === "open" && facts.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
            {facts.map(([k, v]) => (
              <span key={k} className="rounded-md border border-line px-2 py-0.5">
                <span className="text-muted">{k}:</span> {v}
              </span>
            ))}
          </div>
        )}

        {d.state === "done" ? (
          <section className="card mt-6 p-6 text-center sm:p-8">
            <span className="mx-auto mb-3 grid size-12 place-items-center rounded-xl bg-good-bg text-good">
              <CircleCheck className="size-6" />
            </span>
            <h2 className="text-xl font-semibold">{t("Дякуємо! Висновок надіслано")}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">{t("Компанія «{v0}» отримала вашу оцінку. Посилання більше не потрібне.", { v0: d.company.name })}</p>
            {d.approval && <ApprovalBadge approval={d.approval} className="mt-4" />}
          </section>
        ) : (
          <>
            {zoom !== null && <Lightbox images={d.photos} index={zoom} onClose={() => setZoom(null)} onIndex={setZoom} />}
            {d.photos.length > 0 && (
              <section className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                {d.photos.map((src, i) => (
                  <button key={src} type="button" onClick={() => setZoom(i)} aria-label={t("Фото {v0}", { v0: i + 1 })} className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-line bg-panel2">
                    <img src={src} alt="" loading="lazy" className="size-full object-cover" />
                    <span className="absolute bottom-1 left-1 rounded bg-scrim px-1.5 text-[11px] font-semibold text-white">{i + 1}</span>
                    <Maximize2 aria-hidden className="absolute right-1.5 top-1.5 size-4 text-white opacity-0 drop-shadow group-hover:opacity-100" />
                  </button>
                ))}
              </section>
            )}

            <section className="card mt-5 p-5 sm:p-6">
              <h2 className="text-lg font-semibold">{t("Оцінка ШІ")}</h2>
              <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-muted">{t("Висновок")}</dt>
                  <dd className="font-semibold">{verdict.label}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("Ремонт")}</dt>
                  <dd className="font-semibold">{moneyRange(a.repairMinUsd, a.repairMaxUsd, m)}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("Ризик для силової структури")}</dt>
                  <dd className="font-semibold">{LEVEL[a.structuralRisk] ?? a.structuralRisk}</dd>
                </div>
              </dl>
              {a.summary && <p className="mt-4 leading-relaxed text-ink/90">{a.summary}</p>}
              {a.redFlags.length > 0 && (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
                  {a.redFlags.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              )}
            </section>

            <ExternalReviewForm token={token} data={d} onDone={() => setVersion((v) => v + 1)} />
          </>
        )}
      </main>
    </div>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <main className="app-bg grid min-h-screen place-items-center px-4">
      <div className="card max-w-md p-8 text-center">
        <span className="mx-auto mb-4 grid size-12 place-items-center rounded-xl bg-panel2 text-muted">
          <FileSearch className="size-6" />
        </span>
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-muted">{text}</p>
      </div>
    </main>
  );
}
