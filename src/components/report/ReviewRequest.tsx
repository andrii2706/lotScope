"use client";

import { CircleCheck, Clock, Copy, Send, ShieldCheck, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Field, Segmented, confirmDialog, toast } from "@/components/ui";
import { api } from "@/lib/client/api";
import { copyText } from "@/lib/client/clipboard";
import { updateReport } from "@/lib/client/store";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import { REVIEW_STALE_HOURS, isApproved, isRequested, normalizeEmail, waitingHours } from "@/lib/shared/review";
import type { Report, ReportReview } from "@/types/report";

type Target = "company" | "external";

interface Sent {
  review: ReportReview;
  url?: string;
  days?: number;
  email?: string;
  emailed?: boolean;
  notified?: number;
}

export function ReviewRequest({ report, canCancel, canExternal }: { report: Report; canCancel: boolean; canExternal: boolean }) {
  const [open, setOpen] = useState(false);
  const review = report.review ?? null;

  if (isApproved(review)) {
    return (
      <span className="badge badge-soft badge-success h-10 gap-1.5 rounded-[10px] px-3 text-[13px] font-semibold">
        <ShieldCheck className="size-4" /> {t("Погоджено")} · {review?.approvedBy}
      </span>
    );
  }

  if (isRequested(review)) {
    const hours = waitingHours(review);
    const stale = hours >= REVIEW_STALE_HOURS;
    const cancel = async () => {
      const ok = await confirmDialog({ title: t("Скасувати запит на погодження?"), message: t("Експерт більше не бачитиме цей звіт у черзі, а посилання для стороннього експерта перестане діяти."), confirmLabel: t("Скасувати запит"), tone: "danger" });
      if (!ok) return;
      try {
        await api(`/api/reports/${report.id}/review`, { method: "DELETE" });
        updateReport(report.id, { review: null });
      } catch (e) {
        toast({ title: t("Не вдалося скасувати запит"), body: userMessage(e), tone: "bad" }, 5000);
      }
    };
    return (
      <span className={`badge badge-soft h-10 gap-1.5 rounded-[10px] px-3 text-[13px] font-semibold ${stale ? "badge-error" : "badge-warning"}`}>
        <Clock className="size-4" />
        {review?.external ? t("Чекає стороннього експерта") : t("Чекає погодження")} · {hours < 1 ? t("щойно") : t("{v0} год", { v0: hours })}
        {canCancel && (
          <button type="button" aria-label={t("Скасувати запит")} title={t("Скасувати запит")} onClick={() => void cancel()} className="-mr-1 ml-1 rounded-md p-0.5 hover:bg-base-content/10">
            <X className="size-3.5" />
          </button>
        )}
      </span>
    );
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Send className="size-4" /> {t("Надіслати експерту")}
      </Button>
      {open && <ReviewRequestDialog report={report} canExternal={canExternal} onClose={() => setOpen(false)} />}
    </>
  );
}

function ReviewRequestDialog({ report, canExternal, onClose }: { report: Report; canExternal: boolean; onClose: () => void }) {
  const [target, setTarget] = useState<Target>("company");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    window.setTimeout(() => box.current?.querySelector<HTMLElement>("[role=radio], button[type=submit]")?.focus(), 30);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const finish = (result: Sent) => {
    updateReport(report.id, { review: result.review });
    if (result.url) setSent(result);
    else {
      toast({ title: t("Звіт надіслано експерту"), body: t("Експерти компанії отримають сповіщення в обраних ними каналах."), tone: "good" }, 5000);
      onClose();
    }
  };

  const submit = async () => {
    setError("");
    if (target === "external" && !normalizeEmail(email)) return setError(t("Вкажіть пошту експерта."));
    setBusy(true);
    try {
      const result = await api<Sent>(`/api/reports/${report.id}/review`, { body: target === "external" ? { to: "external", email: email.trim(), name: name.trim() } : { to: "company" } });
      finish(result);
    } catch (e) {
      setError(userMessage(e, t("Не вдалося надіслати звіт експерту.")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="no-print modal modal-open modal-bottom z-50 sm:modal-middle" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="review-request-title" className="modal-box w-full max-w-lg border border-base-300 p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="review-request-title" className="text-lg font-semibold">
            {t("Надіслати експерту на погодження")}
          </h2>
          <button type="button" aria-label={t("Закрити")} onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-panel2 hover:text-ink">
            <X className="size-4" />
          </button>
        </div>

        {sent ? (
          <SentBox sent={sent} onClose={onClose} />
        ) : (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
            className="space-y-4"
          >
            {canExternal && (
              <Segmented
                label={t("Кому")}
                value={target}
                onChange={setTarget}
                options={[
                  { value: "company", label: t("Експерт компанії") },
                  { value: "external", label: t("Сторонній експерт") },
                ]}
              />
            )}
            {target === "company" ? (
              <p className="text-sm text-muted">{t("Звіт з'явиться в черзі «Чекають погодження» в усіх експертів компанії, і вони отримають сповіщення в каналах, які самі обрали.")}</p>
            ) : (
              <>
                <p className="text-sm text-muted">{t("Наприклад, майстер СТО-підрядника. Він отримає лист з посиланням на звіт і зможе погодити оцінку без акаунта.")}</p>
                <Field label={t("Пошта експерта")} required>
                  <input className="input w-full" type="email" inputMode="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
                </Field>
                <Field label={t("Ім'я експерта")}>
                  <input className="input w-full" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
                </Field>
              </>
            )}
            {error && <p role="alert" className="rounded-xl bg-bad-bg px-4 py-3 text-sm font-semibold text-bad">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={onClose}>
                {t("Скасувати")}
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? <span aria-hidden className="loading loading-ring loading-sm" /> : <Send className="size-4" />} {t("Надіслати")}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function SentBox({ sent, onClose }: { sent: Sent; onClose: () => void }) {
  const copy = async () => {
    if (sent.url && (await copyText(sent.url))) toast({ title: t("Посилання скопійовано"), tone: "good" }, 3000);
  };
  return (
    <div className="space-y-3">
      {sent.emailed ? (
        <p className="flex items-start gap-2 text-sm font-semibold text-good">
          <CircleCheck className="mt-0.5 size-4 shrink-0" />
          {t("Лист надіслано на {v0}. Посилання діє {v1} днів.", { v0: sent.email ?? "", v1: sent.days ?? 0 })}
        </p>
      ) : (
        <p className="flex items-start gap-2 text-sm font-semibold text-warn">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          {t("Лист на {v0} надіслати не вдалося. Скопіюйте посилання і передайте його експерту самостійно.", { v0: sent.email ?? "" })}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line2 bg-paper p-3">
        <code className="min-w-0 flex-1 truncate text-sm">{sent.url}</code>
        <Button variant="secondary" onClick={() => void copy()}>
          <Copy className="size-4" /> {t("Копіювати")}
        </Button>
      </div>
      <div className="flex justify-end">
        <Button onClick={onClose}>{t("Готово")}</Button>
      </div>
    </div>
  );
}
