"use client";

import { FileSearch, Maximize2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import { Lightbox } from "@/components/ui/Lightbox";
import { PageLoader } from "@/components/ui/Loader";
import { ShopQuoteForm } from "@/components/shops/ShopQuoteForm";
import { accentInk, accentText } from "@/lib/shared/color";
import { fmtDate, langOf, setLang, t } from "@/lib/shared/i18n";
import { ACTION, AIRBAG, LEVEL } from "@/lib/shared/labels";
import { damagesText, engineText, mileageText } from "@/lib/shared/lotText";
import type { PublicShopRequest } from "@/types/shops";

type State = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: PublicShopRequest };

export default function ShopRequestPage() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<State>({ status: "loading" });
  const [zoom, setZoom] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/public/shop/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (r) => {
        const body = (await r.json().catch(() => null)) as { request?: PublicShopRequest; error?: string } | null;
        if (!alive) return;
        if (r.ok && body?.request) {
          setLang(langOf(body.request.company.market));
          document.title = `${body.request.title} · ${body.request.company.name || "LotScope"}`;
          setState({ status: "ready", data: body.request });
        } else setState({ status: "error", message: body?.error ? t(body.error) : t("Посилання більше не діє. Попросіть компанію надіслати нове.") });
      })
      .catch(() => alive && setState({ status: "error", message: t("Не вдалося відкрити звіт. Перевірте інтернет і оновіть сторінку.") }));
    return () => {
      alive = false;
    };
  }, [token]);

  if (state.status === "loading") return <main className="app-bg min-h-screen"><PageLoader label={t("Завантажую звіт…")} /></main>;
  if (state.status === "error") return <Message title={t("Звіт недоступний")} text={state.message} />;

  const d = state.data;
  if (d.state === "expired") return <Message title={t("Термін дії посилання минув")} text={t("Попросіть компанію «{v0}» надіслати нове посилання.", { v0: d.company.name })} />;

  const style = { "--accent": d.company.accent, "--accent-ink": accentInk(d.company.accent), "--accent-text": accentText(d.company.accent, "light") } as CSSProperties;
  const facts = [
    [t("Пробіг"), mileageText(d.lot)],
    [t("Двигун"), engineText(d.lot)],
    [t("Пошкодження"), damagesText(d.lot)],
    ["VIN", d.lot.vin],
  ].filter(([, v]) => v);

  return (
    <div style={style} className="app-bg min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[960px] items-center gap-3 px-4 py-4 sm:px-6">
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

      <main className="mx-auto max-w-[960px] px-4 pb-16 pt-6 sm:px-6">
        <p className="text-sm text-muted">
          {d.requester ? t("{v0} просить оцінити ремонт для {v1}", { v0: d.requester, v1: d.shop.name }) : t("Запит на оцінку ремонту для {v0}", { v0: d.shop.name })} · {t("до {v0}", { v0: fmtDate(d.expiresAt) })}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-[-0.02em] sm:text-[28px]">{d.title}</h1>
        {facts.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
            {facts.map(([k, v]) => (
              <span key={k} className="rounded-md border border-line px-2 py-0.5">
                <span className="text-muted">{k}:</span> {v}
              </span>
            ))}
          </div>
        )}

        {zoom !== null && <Lightbox images={d.photos} index={zoom} onClose={() => setZoom(null)} onIndex={setZoom} />}
        {d.photos.length > 0 && (
          <section className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6" aria-label={t("Фото лота")}>
            {d.photos.map((src, i) => (
              <button key={src} type="button" onClick={() => setZoom(i)} aria-label={t("Фото {v0}", { v0: i + 1 })} className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-line bg-panel2">
                <img src={src} alt="" loading="lazy" className="size-full object-cover" />
                <span className="absolute bottom-1 left-1 rounded bg-scrim px-1.5 text-[11px] font-semibold text-white">{i + 1}</span>
                <Maximize2 aria-hidden className="absolute right-1.5 top-1.5 size-4 text-white opacity-0 drop-shadow group-hover:opacity-100" />
              </button>
            ))}
          </section>
        )}

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <section className="card p-5 sm:p-6">
            <h2 className="text-lg font-semibold">{t("Пошкодження")}</h2>
            <dl className="mt-3 space-y-2 text-sm">
              {d.impactZone && (
                <div>
                  <dt className="text-muted">{t("Зона удару")}</dt>
                  <dd className="font-semibold">{d.impactZone}</dd>
                </div>
              )}
              <div>
                <dt className="text-muted">{t("Ризик для силової структури")}</dt>
                <dd className="font-semibold">{LEVEL[d.structuralRisk] ?? d.structuralRisk}</dd>
                {d.structuralRiskNote && <dd className="text-muted">{d.structuralRiskNote}</dd>}
              </div>
              <div>
                <dt className="text-muted">{t("Подушки безпеки")}</dt>
                <dd className="font-semibold">{AIRBAG[d.airbag] ?? d.airbag}</dd>
              </div>
            </dl>
            {d.missingViews.length > 0 && (
              <>
                <p className="mt-3 text-sm font-semibold">{t("Чого не видно на фото")}</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-muted">
                  {d.missingViews.map((v) => (
                    <li key={v}>{v}</li>
                  ))}
                </ul>
              </>
            )}
          </section>
          <section className="card p-5 sm:p-6">
            <h2 className="text-lg font-semibold">{t("Деталі під ремонт")}</h2>
            {d.parts.length === 0 ? (
              <p className="mt-3 text-sm text-muted">{t("Пошкоджених деталей на фото не знайдено.")}</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {d.parts.map((p, i) => (
                  <li key={`${p.part}-${i}`}>
                    <span className="font-semibold">{p.part}</span> — {ACTION[p.action] ?? p.action}
                    {p.note && <span className="block text-muted">{p.note}</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <ShopQuoteForm token={token} data={d} onSaved={(quote) => setState({ status: "ready", data: { ...d, quote } })} />
        <p className="mt-6 text-center text-xs text-muted">{t("Зроблено в LotScope")}</p>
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
