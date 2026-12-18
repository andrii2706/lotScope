"use client";

import { ArrowRight, Download, ListChecks, Plus, Trash2, Wrench } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, Field, PageHeader, Select, PageLoader } from "@/components/ui";
import { lotTitle } from "@/lib/shared/labels";
import { LESSON_TAGS, MAX_PROMPT_LESSONS } from "@/lib/shared/lessons";
import { removeLesson, saveLesson, setLessonActive, useLessons } from "@/lib/client/lessons";
import { useHydrated, useReports, useSettings } from "@/lib/client/store";
import { userMessage } from "@/lib/shared/errors";
import { expertStats, pct } from "@/lib/shared/expertStats";
import { t, localeOf } from "@/lib/shared/i18n";
import { reviewQueue } from "@/lib/shared/review";
import { ReviewQueue } from "@/components/expert/ReviewQueue";

export default function ExpertPage() {
  const hydrated = useHydrated();
  const lessons = useLessons();
  const reports = useReports();
  const settings = useSettings();
  const [tag, setTag] = useState("Усі");
  const [adding, setAdding] = useState(false);
  const [rule, setRule] = useState("");
  const [newTag, setNewTag] = useState(LESSON_TAGS[0]);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"queue" | "rules" | null>(null);

  if (!hydrated) return <PageLoader />;

  const queue = reviewQueue(reports);
  const view = tab ?? (queue.length > 0 ? "queue" : "rules");

  const s = expertStats(reports);
  const active = lessons.filter((l) => l.active).length;
  const visible = (tag === "Усі" ? lessons : lessons.filter((l) => l.tag === tag)).toSorted((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  async function addLesson() {
    const text = rule.trim();
    if (!text) return;
    setError("");
    try {
      await saveLesson({ rule: text, tag: newTag, expert: settings.expertName, active: true });
      setRule("");
      setAdding(false);
    } catch (e) {
      setError(userMessage(e, t("Не вдалося зберегти поправку.")));
    }
  }

  function exportJson() {
    const data = {
      exportedAt: new Date().toISOString(),
      lessons,
      reviews: reports
        .filter((r) => r.expert)
        .map((r) => ({
          reportId: r.id,
          lot: r.lot,
          ai: {
            verdict: r.analysis.verdict,
            repairMinUsd: r.analysis.repairMinUsd,
            repairMaxUsd: r.analysis.repairMaxUsd,
            damagedParts: r.analysis.damagedParts,
          },
          expert: r.expert,
        })),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `lotscope-expert-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const tiles = [
    { label: t("Перевірено звітів"), value: String(s.reviewed) },
    { label: t("Згода по деталях"), value: pct(s.agreement) },
    { label: t("Ремонт ШІ vs експерт"), value: pct(s.deviation, true) },
    { label: t("Висновок збігся"), value: pct(s.verdictMatch) },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={
          <>
            <ListChecks className="size-3.5" /> {t("Як поправки впливають на оцінки")}
          </>
        }
        title={t("Поправки експерта")}
        description={t("Поправки експерта зберігаються як правила компанії й враховуються в кожному новому аналізі, тому оцінка пошкоджень і ціни ремонту стає точнішою.")}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={exportJson} disabled={lessons.length === 0 && s.reviewed === 0}>
              <Download className="size-4" /> {t("Експорт JSON")}
            </Button>
            <Button
              onClick={() => {
                setTab("rules");
                setAdding(true);
              }}
            >
              <Plus className="size-4" /> {t("Додати поправку")}
            </Button>
          </div>
        }
      />

      <div role="tablist" aria-label={t("Розділи")} className="tabs tabs-box mb-5 w-fit rounded-[10px] bg-base-200 p-1">
        {(
          [
            ["queue", t("Чекають погодження · {v0}", { v0: queue.length })],
            ["rules", t("Поправки експерта")],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setTab(id)} className={`tab h-9 rounded-[7px] px-4 text-[13px] ${view === id ? "tab-active font-semibold" : "font-medium"}`}>
            {label}
          </button>
        ))}
      </div>

      {view === "queue" && <ReviewQueue reports={queue} />}

      {view === "rules" && (
      <>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="card p-4 sm:p-5">
            <p className="text-[13px] font-medium text-muted">{t.label}</p>
            <p className="mt-1 font-display text-2xl font-semibold sm:text-3xl">{t.value}</p>
          </div>
        ))}
      </section>
      <p className="mt-2 text-xs text-faint">
        {t("«Ремонт ШІ vs експерт»: на скільки середина вилки ШІ відрізняється від вилки експерта. Плюс означає, що ШІ завищує. Активних поправок:")} {active}{t("; у кожен аналіз іде до")} {MAX_PROMPT_LESSONS} {t("найсвіжіших.")}
      </p>

      {error && <p className="mt-4 rounded-xl bg-bad-bg px-4 py-3 text-sm font-semibold text-bad">{error}</p>}

      {adding && (
        <section className="card mt-5 p-5 sm:p-6">
          <Field label={t("Нова поправка")} hint={t("Одне загальне правило з причиною. Модель застосує його, коли ситуація збігається.")}>
            <textarea className="textarea w-full min-h-24" value={rule} onChange={(e) => setRule(e.target.value)} />
          </Field>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-bold">
              <span className="text-muted">{t("Тема")}</span>
              <Select size="sm" className="w-52" value={newTag} onChange={setNewTag} options={LESSON_TAGS.map((name) => ({ value: name, label: t(name) }))} />
            </label>
            <Button variant="ghost" className="ml-auto" onClick={() => setAdding(false)}>
              {t("Скасувати")}
            </Button>
            <Button disabled={!rule.trim()} onClick={addLesson}>
              {t("Зберегти поправку")}
            </Button>
          </div>
        </section>
      )}

      <section className="card mt-5 overflow-hidden">
        <div className="flex flex-wrap gap-1.5 border-b border-line p-4">
          {["Усі", ...LESSON_TAGS].map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={tag === name}
              onClick={() => setTag(name)}
              className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${tag === name ? "bg-panel2 text-ink ring-1 ring-line2" : "text-muted hover:text-ink"}`}
            >
              {t(name)}
            </button>
          ))}
        </div>
        {visible.length === 0 ? (
          <div className="p-8 text-center">
            <span className="mx-auto mb-3 grid size-12 place-items-center rounded-xl bg-panel2 text-muted">
              <Wrench className="size-6" />
            </span>
            <p className="font-bold">{t("Поправок ще немає")}</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">
              {t("Відкрийте звіт, натисніть «Перевірити звіт» під фото і заповніть поле «Поправка для наступних оцінок». Або додайте поправку вручну.")}
            </p>
          </div>
        ) : (
          <ul>
            {visible.map((l) => (
              <li key={l.id} className="grid gap-3 border-b border-line p-4 last:border-b-0 sm:p-5 md:grid-cols-[minmax(0,1fr)_12rem_auto] md:items-center">
                <div className="min-w-0">
                  <p className={`leading-relaxed ${l.active ? "font-semibold" : "text-muted line-through decoration-1"}`}>{l.rule}</p>
                  <p className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                    <span className="rounded-full bg-panel2 px-2.5 py-0.5 font-bold">{t(l.tag)}</span>
                    {l.reportId && (
                      <Link href={`/report/${l.reportId}`} className="px-1 py-0.5 font-bold text-accent-text hover:underline">
                        {t("зі звіту")} {l.reportTitle}
                      </Link>
                    )}
                  </p>
                </div>
                <p className="text-sm text-muted">
                  <span className="block font-bold text-ink">{l.expert}</span>
                  {new Date(l.createdAt).toLocaleDateString(localeOf())}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={l.active}
                    onClick={() => setLessonActive(l.id, !l.active).catch((e: unknown) => setError(userMessage(e)))}
                    className={`h-9 rounded-full border px-3.5 text-xs font-semibold ${
                      l.active ? "border-good bg-good-bg text-good" : "border-line2 text-muted"
                    }`}
                  >
                    {l.active ? t("Активна") : t("Вимкнено")}
                  </button>
                  <button
                    type="button"
                    aria-label={t("Видалити поправку")}
                    onClick={() => removeLesson({ id: l.id }).catch((e: unknown) => setError(userMessage(e)))}
                    className="grid size-9 place-items-center rounded-full text-muted hover:bg-bad-bg hover:text-bad"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {s.pending.length > 0 && (
        <section className="mt-5">
          <h2 className="mb-3 text-base font-semibold">{t("Звіти без перевірки")}</h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {s.pending.slice(0, 9).map((r) => (
              <li key={r.id}>
                <Link href={`/report/${r.id}#expert`} className="card flex items-center justify-between gap-3 p-4 transition hover:border-line2">
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{lotTitle(r.lot)}</span>
                    <span className="text-xs text-muted">{new Date(r.createdAt).toLocaleDateString(localeOf())}</span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-accent-text">{t("Перевірити")} <ArrowRight className="inline size-4" /></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      </>
      )}
    </div>
  );
}
