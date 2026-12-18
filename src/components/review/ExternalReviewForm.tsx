"use client";

import { Check, Send, ThumbsDown, ThumbsUp } from "lucide-react";
import { useState } from "react";
import { Button, Field, NumberInput, Segmented, Select } from "@/components/ui";
import { currencySign, moneyRange } from "@/lib/shared/calc";
import { userMessage } from "@/lib/shared/errors";
import { L, t } from "@/lib/shared/i18n";
import { ACTION } from "@/lib/shared/labels";
import { LESSON_TAGS } from "@/lib/shared/lessons";
import type { Money } from "@/lib/shared/calc";
import type { ExpertPartReview, PublicReview, ReviewOutcome, Verdict } from "@/types/report";

const VERDICTS: { value: Verdict; label: string; cls: string }[] = L([
  { value: "buy", label: "Купувати", cls: "border-good bg-good-bg text-good" },
  { value: "caution", label: "Обережно", cls: "border-warn bg-warn-bg text-warn" },
  { value: "avoid", label: "Не брати", cls: "border-bad bg-bad-bg text-bad" },
]);

export function ExternalReviewForm({ token, data, onDone }: { token: string; data: PublicReview; onDone: () => void }) {
  const m: Money = { currency: data.currency, rate: data.rate };
  const sign = currencySign(m);
  const toLocal = (usd: number) => Math.round(usd * m.rate);
  const fromLocal = (value: number) => value / m.rate;
  const parts = data.analysis.damagedParts;

  const [name, setName] = useState(data.name);
  const [outcome, setOutcome] = useState<ReviewOutcome>("approved");
  const [verdict, setVerdict] = useState<Verdict | "">("");
  const [repairMin, setRepairMin] = useState(data.repair.minUsd);
  const [repairMax, setRepairMax] = useState(data.repair.maxUsd);
  const aiRange = moneyRange(data.analysis.repairMinUsd, data.analysis.repairMaxUsd, m);
  const currentRange = moneyRange(data.repair.minUsd, data.repair.maxUsd, m);
  const repairHint = currentRange === aiRange ? t("Оцінка ШІ: {v0}", { v0: aiRange }) : t("Поточна оцінка компанії: {v0} · ШІ: {v1}", { v0: currentRange, v1: aiRange });
  const [review, setReview] = useState<ExpertPartReview[]>(() => parts.map(() => ({ agree: null, costMinUsd: 0, costMaxUsd: 0, note: "" })));
  const [missedParts, setMissedParts] = useState("");
  const [comment, setComment] = useState("");
  const [lesson, setLesson] = useState("");
  const [lessonTag, setLessonTag] = useState(LESSON_TAGS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const setPart = (i: number, patch: Partial<ExpertPartReview>) => setReview((list) => list.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const invalidRange = repairMin > repairMax;

  const submit = async () => {
    setError("");
    if (!name.trim()) return setError(t("Вкажіть своє ім'я."));
    if (invalidRange) return setError(t("Мінімальна вартість ремонту не може перевищувати максимальну."));
    setBusy(true);
    try {
      const res = await fetch(`/api/public/review/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: name.trim(), outcome, verdict, repairMinUsd: repairMin, repairMaxUsd: repairMax, parts: review, missedParts, comment, lesson, lessonTag }),
      });
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(body?.error ? t(body.error) : t("Не вдалося надіслати висновок. Спробуйте ще раз."));
      onDone();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : userMessage(e, t("Не вдалося надіслати висновок. Спробуйте ще раз.")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="mt-6 space-y-5"
    >
      {parts.length > 0 && (
        <section className="card overflow-hidden">
          <h2 className="border-b border-line px-5 py-4 text-lg font-semibold">{t("Пошкоджені деталі")}</h2>
          <ul className="divide-y divide-line">
            {parts.map((p, i) => {
              const r = review[i];
              return (
                <li key={`${p.part}-${i}`} className="grid gap-3 p-4 sm:px-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{p.part}</p>
                      <p className="text-sm text-muted">
                        {ACTION[p.action] ?? p.action} · {moneyRange(p.costMinUsd, p.costMaxUsd, m)}
                        {p.photos?.length ? ` · ${t("фото")} ${p.photos.join(", ")}` : ""}
                      </p>
                      {p.note && <p className="mt-1 text-sm text-ink/80">{p.note}</p>}
                    </div>
                    <div className="flex gap-1.5">
                      <button type="button" aria-pressed={r.agree === true} onClick={() => setPart(i, { agree: r.agree === true ? null : true })} className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${r.agree === true ? "border-good bg-good-bg text-good" : "border-line2 text-muted hover:text-ink"}`}>
                        <ThumbsUp className="size-3.5" /> {t("Згоден")}
                      </button>
                      <button type="button" aria-pressed={r.agree === false} onClick={() => setPart(i, { agree: r.agree === false ? null : false })} className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${r.agree === false ? "border-bad bg-bad-bg text-bad" : "border-line2 text-muted hover:text-ink"}`}>
                        <ThumbsDown className="size-3.5" /> {t("Не згоден")}
                      </button>
                    </div>
                  </div>
                  {r.agree === false && (
                    <div className="grid gap-3 sm:grid-cols-[10rem_10rem_minmax(0,1fr)]">
                      <Field label={t("Від, {v0}", { v0: sign })}>
                        <NumberInput value={toLocal(r.costMinUsd)} onChange={(v) => setPart(i, { costMinUsd: fromLocal(v) })} />
                      </Field>
                      <Field label={t("До, {v0}", { v0: sign })}>
                        <NumberInput value={toLocal(r.costMaxUsd)} onChange={(v) => setPart(i, { costMaxUsd: fromLocal(v) })} />
                      </Field>
                      <Field label={t("Чому")}>
                        <input className="input w-full" value={r.note} onChange={(e) => setPart(i, { note: e.target.value })} />
                      </Field>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="card space-y-5 p-5 sm:p-6">
        <h2 className="text-lg font-semibold">{t("Ваш висновок")}</h2>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-ink">{t("Висновок щодо лота")}</p>
          <div role="radiogroup" aria-label={t("Висновок щодо лота")} className="flex flex-wrap gap-2">
            {VERDICTS.map((v) => (
              <button key={v.value} type="button" role="radio" aria-checked={verdict === v.value} onClick={() => setVerdict(verdict === v.value ? "" : v.value)} className={`h-10 rounded-full border px-4 text-sm font-semibold ${verdict === v.value ? v.cls : "border-line2 text-muted hover:text-ink"}`}>
                {v.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("Ремонт від, {v0}", { v0: sign })} hint={repairHint}>
            <NumberInput value={toLocal(repairMin)} onChange={(v) => setRepairMin(fromLocal(v))} />
          </Field>
          <Field label={t("Ремонт до, {v0}", { v0: sign })}>
            <NumberInput value={toLocal(repairMax)} onChange={(v) => setRepairMax(fromLocal(v))} />
          </Field>
        </div>
        {invalidRange && <p className="text-sm font-semibold text-bad">{t("Мінімальна вартість ремонту не може перевищувати максимальну.")}</p>}
        <Field label={t("Що ШІ пропустив")}>
          <textarea className="textarea w-full min-h-20" value={missedParts} onChange={(e) => setMissedParts(e.target.value)} />
        </Field>
        <Field label={t("Коментар експерта")}>
          <textarea className="textarea w-full min-h-24" placeholder={t("Як би ви оцінили цей лот і чому")} value={comment} onChange={(e) => setComment(e.target.value)} />
        </Field>
        <div className="rounded-xl border border-line2 bg-paper p-4">
          <Field label={t("Поправка для наступних оцінок")} hint={t("Одне загальне правило, яке допоможе на інших лотах. Наприклад: «Якщо удар у низ задньої дверки з розривом металу, закладай ремонт порога».")}>
            <textarea className="textarea w-full min-h-20" value={lesson} onChange={(e) => setLesson(e.target.value)} />
          </Field>
          <label className="mt-3 flex items-center gap-2 text-sm font-bold">
            <span className="text-muted">{t("Тема")}</span>
            <Select size="sm" className="w-52" value={lessonTag} onChange={setLessonTag} options={LESSON_TAGS.map((tag) => ({ value: tag, label: t(tag) }))} />
          </label>
        </div>
      </section>

      <section className="card space-y-4 p-5 sm:p-6">
        <Segmented
          label={t("Погодження оцінки")}
          value={outcome}
          onChange={setOutcome}
          className="max-w-md"
          options={[
            { value: "approved", label: t("Погоджено") },
            { value: "corrected", label: t("Погоджено з поправками") },
          ]}
        />
        <Field label={t("Ваше ім'я")} required hint={t("Його побачить клієнт поруч з позначкою «Оцінку погодив експерт СТО».")}>
          <input className="input w-full max-w-md" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        {error && <p role="alert" className="rounded-xl bg-bad-bg px-4 py-3 text-sm font-semibold text-bad">{error}</p>}
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? <span aria-hidden className="loading loading-ring loading-sm" /> : outcome === "approved" ? <Check className="size-5" /> : <Send className="size-5" />}
          {t("Надіслати висновок")}
        </Button>
      </section>
    </form>
  );
}
