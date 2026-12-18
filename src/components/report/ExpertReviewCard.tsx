"use client";

import { Check, Clock, ListChecks, Pencil, ShieldCheck, Wrench, X } from "lucide-react";
import { useState } from "react";
import { currencySign, moneyOf, moneyRange } from "@/lib/shared/calc";
import { useCostSettings } from "@/lib/client/rates";
import { ACTION, VERDICT, lotTitle } from "@/lib/shared/labels";
import { LESSON_TAGS } from "@/lib/shared/lessons";
import { removeLesson, saveLesson } from "@/lib/client/lessons";
import { useMe } from "@/lib/client/me";
import { getSettings, saveSettings, updateReport } from "@/lib/client/store";
import { Button, Field, NumberInput, Segmented, Select } from "@/components/ui";
import { approvedReview, isApproved, isRequested, waitingHours } from "@/lib/shared/review";
import { userMessage } from "@/lib/shared/errors";
import type { ExpertPartReview, ExpertReview, Report, ReviewOutcome, Verdict } from "@/types/report";
import { t, L, localeOf } from "@/lib/shared/i18n";

type Decision = ReviewOutcome | "none";

const VERDICTS: { value: Verdict; label: string; cls: string }[] = L([
  { value: "buy", label: "Купувати", cls: "border-good bg-good-bg text-good" },
  { value: "caution", label: "Обережно", cls: "border-warn bg-warn-bg text-warn" },
  { value: "avoid", label: "Не брати", cls: "border-bad bg-bad-bg text-bad" },
]);

function blank(report: Report): ExpertReview {
  return {
    expert: getSettings().expertName,
    verdict: "",
    repairMinUsd: 0,
    repairMaxUsd: 0,
    parts: report.analysis.damagedParts.map(() => ({ agree: null, costMinUsd: 0, costMaxUsd: 0, note: "" })),
    missedParts: "",
    comment: "",
    lesson: "",
    lessonTag: LESSON_TAGS[0],
    useLesson: true,
    reviewedAt: "",
  };
}

export function ExpertReviewCard({ report }: { report: Report }) {
  const saved = report.expert;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ExpertReview>(() => saved ?? blank(report));
  const [applyRange, setApplyRange] = useState(true);
  const m = moneyOf(useCostSettings());
  const sign = currencySign(m);
  const toLocal = (usdValue: number) => Math.round(usdValue * m.rate);
  const fromLocal = (value: number) => value / m.rate;
  const me = useMe();
  const canTeach = me.status === "ready" && (me.user?.role === "expert");
  const requested = isRequested(report.review);
  const [decision, setDecision] = useState<Decision>(() => (isApproved(report.review) ? (report.review?.outcome ?? "approved") : requested ? "approved" : "none"));

  const set = <K extends keyof ExpertReview>(key: K, value: ExpertReview[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const setPart = (i: number, patch: Partial<ExpertPartReview>) =>
    setDraft((d) => ({ ...d, parts: d.parts.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));

  const parts = report.analysis.damagedParts;
  const reviewed = draft.parts.filter((p) => p.agree !== null).length;
  const disagreed = draft.parts.filter((p) => p.agree === false).length;
  const invalidRepairRange = draft.repairMinUsd > draft.repairMaxUsd;
  const canSave = Boolean(
    draft.expert.trim() && (draft.verdict || reviewed > 0 || draft.comment.trim() || draft.lesson.trim()),
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (!canSave || saving || invalidRepairRange) return;
    setSaving(true);
    setError("");
    try {
      if (canTeach && draft.lesson.trim()) {
        await saveLesson({
          rule: draft.lesson.trim(),
          tag: draft.lessonTag,
          reportId: report.id,
          reportTitle: lotTitle(report.lot),
          expert: draft.expert.trim(),
          active: draft.useLesson,
        });
      } else if (canTeach && saved?.lesson) {
        await removeLesson({ reportId: report.id });
      }
    } catch (e) {
      setError(userMessage(e, t("Не вдалося зберегти поправку.")));
      setSaving(false);
      return;
    }
    setSaving(false);
    const review: ExpertReview = {
      ...draft,
      expert: draft.expert.trim(),
      lesson: draft.lesson.trim(),
      reviewedAt: new Date().toISOString(),
    };
    const patch: Partial<Report> = { expert: review };
    if (canTeach && decision !== "none" && !isApproved(report.review)) patch.review = approvedReview(report.review, { by: review.expert, byId: me.status === "ready" ? me.user?.id : undefined, outcome: decision });
    if (applyRange && review.repairMaxUsd > 0) {
      patch.overrides = {
        ...report.overrides,
        repairMinUsd: Math.min(review.repairMinUsd, review.repairMaxUsd),
        repairMaxUsd: Math.max(review.repairMinUsd, review.repairMaxUsd),
      };
    }
    updateReport(report.id, patch);
    const settings = getSettings();
    if (settings.expertName !== review.expert) saveSettings({ ...settings, expertName: review.expert });
    setOpen(false);
  }

  const verdictInfo = saved?.verdict ? VERDICT[saved.verdict] : null;

  return (
    <section
      id="expert"
      className="no-print card mt-5 overflow-hidden border-[color-mix(in_oklch,var(--series-1)_45%,var(--line))]"
    >
      <header className="flex flex-wrap items-center gap-3 p-5 sm:px-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[color-mix(in_oklch,var(--series-1)_18%,transparent)] text-[var(--series-1)]">
          <Wrench className="size-5" />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="text-base font-semibold tracking-tight sm:text-lg">{t("Перевірка експерта СТО")}</h2>
          {saved ? (
            <p className="text-sm text-muted">
              {saved.expert} · {new Date(saved.reviewedAt).toLocaleDateString(localeOf())}
              {verdictInfo && (
                <>
                  {" "}
                  {t("· висновок:")} <span className="font-bold text-ink">{verdictInfo.label}</span>
                </>
              )}
              {saved.repairMaxUsd > 0 && (
                <>
                  {" "}
                  {t("· ремонт")} {moneyRange(saved.repairMinUsd, saved.repairMaxUsd, m)}
                </>
              )}
              {saved.parts.some((p) => p.agree !== null) && (
                <>
                  {" "}
                  {t("· незгод по деталях:")} {saved.parts.filter((p) => p.agree === false).length} {t("з")}{" "}
                  {saved.parts.filter((p) => p.agree !== null).length}
                </>
              )}
            </p>
          ) : (
            <p className="text-sm text-muted">
              {t("Досвідчений майстер звіряє оцінку ШІ. Його поправки стають правилами компанії для наступних аналізів.")}
            </p>
          )}
        </div>
        {!open && (
          <Button variant={saved ? "secondary" : "primary"} onClick={() => setOpen(true)}>
            {saved ? <Pencil className="size-4" /> : <Wrench className="size-4" />}
            {saved ? t("Редагувати перевірку") : t("Перевірити звіт")}
          </Button>
        )}
      </header>

      {requested && (
        <p className="flex flex-wrap items-center gap-2 border-t border-line bg-warn-bg px-5 py-3 text-sm text-warn sm:px-6">
          <Clock className="size-4 shrink-0" />
          <span className="font-semibold">{t("Чекає вашого погодження")}</span>
          <span className="text-ink/80">
            {t("надіслав {v0}", { v0: report.review?.requestedBy ?? "" })} · {waitingHours(report.review) < 1 ? t("щойно") : t("{v0} год тому", { v0: waitingHours(report.review) })}
          </span>
        </p>
      )}
      {isApproved(report.review) && (
        <p className="flex flex-wrap items-center gap-2 border-t border-line bg-good-bg px-5 py-3 text-sm text-good sm:px-6">
          <ShieldCheck className="size-4 shrink-0" />
          <span className="font-semibold">{report.review?.outcome === "corrected" ? t("Погоджено з поправками") : t("Погоджено")}</span>
          <span className="text-ink/80">
            {report.review?.approvedBy} · {report.review?.approvedAt ? new Date(report.review.approvedAt).toLocaleDateString(localeOf()) : ""}
          </span>
        </p>
      )}

      {!open && saved && (saved.comment || saved.lesson) && (
        <div className="grid gap-3 border-t border-line px-5 py-4 text-sm sm:px-6 md:grid-cols-2">
          {saved.comment && <p className="leading-relaxed text-ink/90">{saved.comment}</p>}
          {saved.lesson && (
            <p className="flex gap-2 leading-relaxed text-ink/90">
              <ListChecks className="mt-0.5 size-4 shrink-0 text-accent-text" />
              <span>
                <span className="font-bold">{t("Поправка для наступних оцінок")}{saved.useLesson ? "" : t(" (вимкнено)")}: </span>
                {saved.lesson}
              </span>
            </p>
          )}
        </div>
      )}

      {open && (
        <div className="space-y-6 border-t border-line p-5 sm:p-6">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)]">
            <Field label={t("Експерт")} required>
              <input
                className="input w-full"
                placeholder={t("Ім'я, спеціалізація")}
                value={draft.expert}
                onChange={(e) => set("expert", e.target.value)}
              />
            </Field>
            <div>
              <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Висновок експерта")}</span>
              <div role="radiogroup" aria-label={t("Висновок експерта")} className="grid grid-cols-3 gap-1.5">
                {VERDICTS.map((v) => (
                  <button
                    key={v.value}
                    type="button"
                    role="radio"
                    aria-checked={draft.verdict === v.value}
                    onClick={() => set("verdict", draft.verdict === v.value ? "" : v.value)}
                    className={`min-h-11 rounded-xl border text-[13px] font-semibold transition ${
                      draft.verdict === v.value ? v.cls : "border-line2 text-muted hover:text-ink"
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label={t("Ремонт від")}>
                <NumberInput value={toLocal(draft.repairMinUsd)} onChange={(v) => set("repairMinUsd", fromLocal(v))} suffix={sign} />
              </Field>
              <Field label={t("Ремонт до")}>
                <NumberInput value={toLocal(draft.repairMaxUsd)} onChange={(v) => set("repairMaxUsd", fromLocal(v))} suffix={sign} />
              </Field>
              {invalidRepairRange && (
                <p role="alert" className="col-span-2 text-xs font-semibold text-bad">
                  {t("Мінімальна вартість ремонту не може перевищувати максимальну.")}
                </p>
              )}
            </div>
          </div>
          <p className="-mt-3 text-xs text-muted">
            {t("ШІ оцінив ремонт у")} {moneyRange(report.analysis.repairMinUsd, report.analysis.repairMaxUsd, m)}.
          </p>

          {parts.length > 0 && (
            <div>
              <p className="mb-2 text-[13px] font-medium text-ink">
                {t("Деталі від ШІ")}{" "}
                <span className="font-semibold text-muted">
                  {t("· перевірено")} {reviewed} {t("з")} {parts.length}{t(", незгод")} {disagreed}
                </span>
              </p>
              <ul className="divide-y divide-line rounded-xl border border-line">
                {parts.map((p, i) => {
                  const r = draft.parts[i] ?? { agree: null, costMinUsd: 0, costMaxUsd: 0, note: "" };
                  return (
                    <li
                      key={`${p.part}-${i}`}
                      className="grid gap-3 p-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="font-bold">{p.part}</p>
                        <p className="text-xs text-muted">
                          {ACTION[p.action]} · {moneyRange(p.costMinUsd, p.costMaxUsd, m)}
                          {p.note && ` · ${p.note}`}
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          aria-pressed={r.agree === true}
                          onClick={() => setPart(i, { agree: r.agree === true ? null : true })}
                          className={`inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-semibold ${
                            r.agree === true
                              ? "border-good bg-good-bg text-good"
                              : "border-line2 text-muted hover:text-ink"
                          }`}
                        >
                          <Check className="size-3.5" /> {t("Згоден")}
                        </button>
                        <button
                          type="button"
                          aria-pressed={r.agree === false}
                          onClick={() => setPart(i, { agree: r.agree === false ? null : false })}
                          className={`inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-semibold ${
                            r.agree === false
                              ? "border-[var(--series-1)] bg-[color-mix(in_oklch,var(--series-1)_15%,transparent)] text-[var(--series-1)]"
                              : "border-line2 text-muted hover:text-ink"
                          }`}
                        >
                          <X className="size-3.5" /> {t("Ні")}
                        </button>
                      </div>
                      {r.agree === false && (
                        <div className="grid gap-2 sm:col-span-2 sm:grid-cols-[8rem_8rem_minmax(0,1fr)]">
                          <NumberInput
                            value={toLocal(r.costMinUsd)}
                            onChange={(v) => setPart(i, { costMinUsd: fromLocal(v) })}
                            suffix={sign}
                            placeholder={t("від")}
                          />
                          <NumberInput
                            value={toLocal(r.costMaxUsd)}
                            onChange={(v) => setPart(i, { costMaxUsd: fromLocal(v) })}
                            suffix={sign}
                            placeholder={t("до")}
                          />
                          <input
                            className="input w-full"
                            aria-label={t("Що не так з оцінкою: {v0}", { v0: p.part })}
                            placeholder={t("Що не так: дія, ціна, деталь")}
                            value={r.note}
                            onChange={(e) => setPart(i, { note: e.target.value })}
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t("Що ШІ пропустив")}>
              <textarea
                className="textarea w-full min-h-24"
                placeholder={t("Деталі чи ризики, яких немає у звіті")}
                value={draft.missedParts}
                onChange={(e) => set("missedParts", e.target.value)}
              />
            </Field>
            <Field label={t("Коментар експерта")}>
              <textarea
                className="textarea w-full min-h-24"
                placeholder={t("Як би ви оцінили цей лот і чому")}
                value={draft.comment}
                onChange={(e) => set("comment", e.target.value)}
              />
            </Field>
          </div>

          {canTeach ? (
            <div className="rounded-xl border border-line2 bg-paper p-4">
              <Field
                label={t("Поправка для наступних оцінок")}
                hint={t("Одне загальне правило, яке допоможе на інших лотах. Наприклад: «Якщо удар у низ задньої дверки з розривом металу, закладай ремонт порога».")}
              >
                <textarea
                  className="textarea w-full min-h-20"
                  value={draft.lesson}
                  onChange={(e) => set("lesson", e.target.value)}
                />
              </Field>
              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
                <label className="flex items-center gap-2 text-sm font-bold">
                  <span className="text-muted">{t("Тема")}</span>
                  <Select size="sm" className="w-52" value={draft.lessonTag} onChange={(v) => set("lessonTag", v)} options={LESSON_TAGS.map((name) => ({ value: name, label: t(name) }))} />
                </label>
                <label className="flex items-center gap-2 text-sm font-bold">
                  <input
                    type="checkbox"
                    className="size-4.5 accent-[var(--accent)]"
                    checked={draft.useLesson}
                    onChange={(e) => set("useLesson", e.target.checked)}
                  />
                  {t("Враховувати в наступних аналізах")}
                </label>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted">{t("Поправки для наступних оцінок пишуть технічні спеціалісти СТО.")}</p>
          )}

          {canTeach && !isApproved(report.review) && (
            <Segmented
              label={t("Погодження оцінки")}
              value={decision}
              onChange={setDecision}
              className="max-w-xl"
              options={[
                { value: "approved", label: t("Погоджено") },
                { value: "corrected", label: t("Погоджено з поправками") },
                { value: "none", label: t("Поки не погоджую") },
              ]}
            />
          )}

          <div className="flex flex-wrap items-center gap-3">
            {draft.repairMaxUsd > 0 && (
              <label className="mr-auto flex items-center gap-2 text-sm font-bold">
                <input
                  type="checkbox"
                  className="size-4.5 accent-[var(--accent)]"
                  checked={applyRange}
                  onChange={(e) => setApplyRange(e.target.checked)}
                />
                {t("Використати вилку експерта в ціні під ключ")}
              </label>
            )}
            <Button
              variant="ghost"
              className="ml-auto"
              onClick={() => {
                setDraft(saved ?? blank(report));
                setOpen(false);
              }}
            >
              {t("Скасувати")}
            </Button>
            <Button disabled={!canSave || saving || invalidRepairRange} onClick={save}>
              <Check className="size-4" /> {canTeach && decision !== "none" && !isApproved(report.review) ? t("Зберегти й погодити") : t("Зберегти перевірку")}
            </Button>
          </div>
          {error && <p className="-mt-3 text-right text-sm font-semibold text-bad">{error}</p>}
          {!canSave && (
            <p className="-mt-3 text-right text-xs text-muted">
              {t("Вкажіть експерта й хоча б висновок, оцінку деталі чи коментар.")}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
