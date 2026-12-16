"use client";

import { CarFront, FileSearch, Maximize2, Printer, ShieldCheck, ThumbsUp, TriangleAlert, Wind, Crosshair } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Lightbox } from "@/components/ui/Lightbox";
import { PartsList } from "@/components/report/PartsList";
import { PoweredBy } from "@/components/report/PoweredBy";
import { ApprovalBadge } from "@/components/report/ApprovalBadge";
import { ScoreRing } from "@/components/report/ScoreRing";
import { Fact, ListBlock, Block } from "@/components/report/ReportBlocks";
import { VERDICT_ICON } from "@/components/report/reportStyles";
import { money, moneyRange, usd } from "@/lib/shared/calc";
import { accentInk, accentText } from "@/lib/shared/color";
import { AIRBAG, LEVEL, LEVEL_TONE, LIKELIHOOD, TONE_BG, TONE_TEXT, VERDICT } from "@/lib/shared/labels";
import { mainRisk } from "@/lib/shared/decision";
import { RUN_TEXT, damagesText, engineText, mileageText, titleInfo } from "@/lib/shared/lotText";
import { fmtDate, langOf, setLang, t } from "@/lib/shared/i18n";
import type { PublicReport } from "@/types/report";
import { PageLoader } from "@/components/ui/Loader";

const SERIES = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)"];

export default function SharedReportPage() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<{ status: "loading" } | { status: "error"; message: string } | { status: "ready"; report: PublicReport }>({ status: "loading" });
  const [photo, setPhoto] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  const gallery = useRef<HTMLDivElement>(null);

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

  const r = state.report;
  const a = r.analysis;
  const cost = r.cost;
  const verdict = VERDICT[a.verdict] ?? VERDICT.caution;
  const VerdictIcon = VERDICT_ICON[a.verdict] ?? VERDICT_ICON.caution;
  const hasMarket = cost.marketPriceUsd > 0;
  const total = cost.groups.reduce((s, g) => s + g.subtotal, 0);
  const risk = mainRisk({ analysis: a });
  const title = titleInfo(r.lot.titleType);
  const facts = [
    [t("Пробіг"), mileageText(r.lot)],
    [t("Двигун"), engineText(r.lot)],
    [t("Пошкодження"), damagesText(r.lot)],
    [t("Документ"), title ? [title.label, title.region].filter(Boolean).join(", ") : ""],
    [t("Стан"), RUN_TEXT[r.lot.runStatus]],
    ["VIN", r.lot.vin],
  ].filter(([, v]) => v);
  const style = { "--accent": r.company.accent, "--accent-ink": accentInk(r.company.accent), "--accent-text": accentText(r.company.accent, "light") } as CSSProperties;
  const active = Math.min(photo, Math.max(0, r.photos.length - 1));
  const focusPhotos = new Set(focus === null ? [] : (a.damagedParts[focus]?.photos ?? []).map((n) => n - 1));

  return (
    <div style={style} className="app-bg min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[1080px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {r.company.logo ? (
              <img src={r.company.logo} alt="" className="h-10 w-auto max-w-36 object-contain" />
            ) : (
              <span className="grid size-10 place-items-center rounded-xl bg-accent text-lg font-bold text-accent-ink">{(r.company.name.trim().charAt(0) || "L").toUpperCase()}</span>
            )}
            <div className="min-w-0">
              <p className="truncate font-semibold">{r.company.name || "LotScope"}</p>
              {r.company.contact && <p className="truncate text-sm text-muted">{r.company.contact}</p>}
            </div>
          </div>
          <button type="button" onClick={() => window.print()} className="no-print inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-line2 bg-surface px-4 text-sm font-semibold hover:bg-panel2">
            <Printer className="size-4" /> {t("Друкувати або PDF")}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1080px] px-4 pb-16 pt-6 sm:px-6">
        <p className="text-sm text-muted">{t("Звіт про лот")} · {fmtDate(r.createdAt, { day: "numeric", month: "long", year: "numeric" })}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-[-0.02em] sm:text-[28px]">{r.title}</h1>
        {r.approval && <ApprovalBadge approval={r.approval} className="mt-3" />}

        {r.demo && (
          <p className="mt-4 rounded-xl border border-warn/30 bg-warn-bg px-4 py-3 text-sm text-warn">{t("Демо-звіт: опис пошкоджень — приклад, а не аналіз фото цього авто.")}</p>
        )}

        {zoom && <Lightbox images={r.photos} index={active} onClose={() => setZoom(false)} onIndex={setPhoto} />}

        <section className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div ref={gallery} className="card flex min-w-0 flex-col gap-3 p-3">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-panel2">
              {r.photos.length > 0 ? (
                <img src={r.photos[active]} alt={t("Фото {v0}", { v0: active + 1 })} className="absolute inset-0 size-full object-cover" />
              ) : (
                <div className="absolute inset-0 grid place-items-center text-faint">
                  <CarFront className="size-20" strokeWidth={1.2} />
                </div>
              )}
              {r.photos.length > 0 && (
                <button type="button" aria-label={t("Збільшити фото")} onClick={() => setZoom(true)} className="no-print absolute bottom-3 right-3 grid size-9 place-items-center rounded-lg bg-scrim text-white">
                  <Maximize2 className="size-4" />
                </button>
              )}
            </div>
            {r.photos.length > 1 && (
              <ul className="no-print grid grid-cols-6 gap-2">
                {r.photos.map((src, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => setPhoto(i)}
                      aria-label={t("Показати фото {v0}", { v0: i + 1 })}
                      aria-pressed={i === active}
                      className={`block aspect-[4/3] w-full overflow-hidden rounded-lg ring-2 ${i === active ? "ring-accent-text" : focusPhotos.has(i) ? "ring-warn" : "ring-transparent"}`}
                    >
                      <img src={src} alt="" className="size-full object-cover" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card flex min-w-0 flex-col p-5 sm:p-6">
            <div className="flex items-center gap-4">
              <ScoreRing score={a.conditionScore} tone={verdict.tone} size={76} />
              <div className="min-w-0">
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold ${TONE_BG[verdict.tone]} ${TONE_TEXT[verdict.tone]}`}>
                  <VerdictIcon className="size-4" strokeWidth={2.4} />
                  {verdict.label}
                </span>
                <p className="mt-1.5 text-sm leading-snug text-muted">{verdict.text}</p>
              </div>
            </div>
            <div className="mt-5 border-t border-line pt-5">
              <p className="text-[13px] font-medium text-muted">{t("Ціна під ключ")}</p>
              <p className="mt-1 text-[28px] font-bold leading-tight tracking-[-0.02em] sm:text-[34px]">{moneyRange(cost.totalMinUsd, cost.totalMaxUsd, cost)}</p>
              <p className="mt-1 text-[13px] text-muted">{r.lot.bidUsd > 0 ? t("при ставці {v0} · з розмитненням і ремонтом", { v0: usd(r.lot.bidUsd) }) : t("з розмитненням і ремонтом")}</p>
            </div>
            {hasMarket && (
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-panel2 px-3 py-2.5">
                  <p className="text-xs font-medium text-muted">{t("Схожі авто на ринку")}</p>
                  <p className="mt-0.5 text-[17px] font-semibold">{money(cost.marketPriceUsd, cost)}</p>
                </div>
                <div className="rounded-xl bg-panel2 px-3 py-2.5">
                  <p className="text-xs font-medium text-muted">{cost.savingsUsd >= 0 ? t("Ваша вигода") : t("Дорожче за ринок на")}</p>
                  <p className={`mt-0.5 text-[17px] font-semibold ${cost.savingsUsd > 0 ? "text-good" : "text-bad"}`}>
                    {money(Math.abs(cost.savingsUsd), cost)} · {Math.abs(cost.savingsPct).toFixed(0)} %
                  </p>
                </div>
              </div>
            )}
            <p className={`mt-4 flex gap-2 rounded-xl px-3 py-2.5 text-sm ${risk.tone === "good" ? "bg-good-bg text-good" : risk.tone === "bad" ? "bg-bad-bg text-bad" : "bg-warn-bg text-warn"}`}>
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              <span>
                <span className="font-semibold">{t("Головний ризик:")}</span> {risk.text}
              </span>
            </p>
          </div>
        </section>

        <Block title={t("Коротко")}>
          <div className="card p-5 sm:p-6">
            <p className="max-w-4xl text-[15px] leading-relaxed text-ink/90">{a.summary}</p>
            {facts.length > 0 && (
              <dl className="mt-5 grid gap-x-6 gap-y-3.5 border-t border-line pt-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {facts.map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs font-medium text-muted">{label}</dt>
                    <dd className={`mt-0.5 break-words font-semibold ${label === "VIN" ? "font-mono text-[13px]" : ""}`}>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </Block>

        <section className="mt-5 grid gap-3.5 md:grid-cols-3">
          <Fact icon={<Crosshair className="size-4" />} label={t("Зона удару")} value={a.impactZone || t("не визначено")} />
          <Fact icon={<ShieldCheck className="size-4" />} label={t("Ризик для силової структури")} value={LEVEL[a.structuralRisk]} tone={LEVEL_TONE[a.structuralRisk]} note={a.structuralRiskNote} />
          <Fact icon={<Wind className="size-4" />} label={t("Подушки за фото")} value={AIRBAG[a.airbagAssessment]} tone={a.airbagAssessment === "deployed" ? "bad" : a.airbagAssessment === "unknown" ? "warn" : "good"} note={a.airbagNote} />
        </section>

        {a.damagedParts.length > 0 && (
          <Block title={t("Пошкоджені деталі")}>
            <PartsList
              parts={a.damagedParts}
              money={cost}
              photoCount={r.photos.length}
              focus={focus}
              onPhoto={(n, i) => {
                setPhoto(n - 1);
                setFocus(i);
                gallery.current?.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
            />
          </Block>
        )}

        {a.scenarios.length > 0 && (
          <Block title={t("Сценарії ремонту")}>
            <ul className="grid gap-3 md:grid-cols-3">
              {a.scenarios.map((s, i) => (
                <li key={i} className="card p-4">
                  <span className="text-xs font-medium text-muted">{LIKELIHOOD[s.likelihood]}</span>
                  <p className="mt-1 font-semibold">{s.name}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">{s.description}</p>
                  <p className="mt-2 font-semibold">{moneyRange(s.repairMinUsd, s.repairMaxUsd, cost)}</p>
                </li>
              ))}
            </ul>
          </Block>
        )}

        {total > 0 && (
          <Block title={t("З чого складається ціна")}>
            <div className="card p-5 sm:p-6">
              <div className="flex h-3.5 w-full gap-0.5" role="img" aria-label={t("Структура ціни під ключ")}>
                {cost.groups.map((g, i) => (g.subtotal > 0 ? <div key={g.title} className="h-full min-w-1 first:rounded-l-[4px] last:rounded-r-[4px]" style={{ width: `${(g.subtotal / total) * 100}%`, background: SERIES[i] }} /> : null))}
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {cost.groups.map((g, i) => (
                  <div key={g.title} className="flex items-start gap-2">
                    <span aria-hidden className="mt-1 size-2.5 shrink-0 rounded-[3px]" style={{ background: SERIES[i] }} />
                    <span>
                      <dt className="text-xs font-semibold text-muted">{t(g.title)}</dt>
                      <dd className="text-sm font-semibold">{money(g.subtotal, cost)}</dd>
                    </span>
                  </div>
                ))}
              </dl>
            </div>
          </Block>
        )}

        {r.expert && (r.expert.comment || r.expert.verdict) && (
          <Block title={t("Висновок експерта СТО")}>
            <div className="card p-5 sm:p-6 text-sm">
              <p className="font-semibold">
                {r.expert.expert}
                {r.expert.verdict && ` · ${VERDICT[r.expert.verdict]?.label ?? ""}`}
              </p>
              {r.expert.comment && <p className="mt-1 leading-relaxed text-muted">{r.expert.comment}</p>}
            </div>
          </Block>
        )}

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <ListBlock icon={<TriangleAlert className="size-4" />} title={t("Ризики")} items={a.redFlags} tone="bad" empty={t("Явних ризиків на фото не видно.")} />
          <ListBlock icon={<ThumbsUp className="size-4" />} title={t("Що на користь лота")} items={a.positives} tone="good" empty={t("Не виявлено.")} />
        </div>

        {a.historyProvided && (
          <Block title={t("Історія за VIN")}>
            <div className="card p-5 text-sm sm:p-6">
              <p className="leading-relaxed">{a.historySummary}</p>
              {a.historyFindings.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
                  {a.historyFindings.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              )}
            </div>
          </Block>
        )}

        <p className="mt-8 max-w-4xl text-xs leading-relaxed text-faint">
          {t("Оцінку пошкоджень зроблено штучним інтелектом за фото з аукціону. Вона не замінює огляд авто на майданчику та перевірку історії за VIN: приховані пошкодження на фото не видно. Суми є попередніми і можуть змінитися після торгів та фактичного ремонту.")}
        </p>
        {r.company.poweredBy && <PoweredBy refCode={r.company.refCode} pl={r.company.market === "pl"} className="mt-4" />}
      </main>
    </div>
  );
}
