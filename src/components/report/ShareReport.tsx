"use client";

import { Copy, ExternalLink, Eye, Link2, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, confirmDialog, toast } from "@/components/ui";
import { api } from "@/lib/client/api";
import { copyText } from "@/lib/client/clipboard";
import { updateReport } from "@/lib/client/store";
import { fmtDateTime, t } from "@/lib/shared/i18n";
import type { Report } from "@/types/report";

type Share = NonNullable<Report["share"]>;

export function shareUrl(token: string): string {
  return `${window.location.origin}/r/${token}`;
}

export function ShareReport({ report, locked = false, canOverride = false }: { report: Report; locked?: boolean; canOverride?: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const share = report.share ?? null;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const create = async () => {
    if (!share && locked) {
      if (!canOverride) return;
      const ok = await confirmDialog({
        title: t("Оцінку ще не погоджено"),
        message: t("У компанії ввімкнено обов'язкове погодження експертом. Віддати звіт клієнту без погодження? Це буде записано в журнал дій."),
        confirmLabel: t("Віддати без погодження"),
        tone: "danger",
      });
      if (!ok) return;
    }
    setOpen(true);
    if (share) return;
    setBusy(true);
    setError("");
    try {
      const res = await api<{ share: Share }>(`/api/reports/${report.id}/share`, { method: "POST", body: locked ? { override: true } : {} });
      updateReport(report.id, { share: res.share });
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Не вдалося створити посилання."));
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    const ok = await confirmDialog({
      title: t("Вимкнути посилання?"),
      message: t("Клієнт більше не зможе відкрити звіт за цим посиланням. Нове посилання можна створити будь-коли."),
      confirmLabel: t("Вимкнути"),
      tone: "danger",
    });
    if (!ok) return;
    try {
      await api(`/api/reports/${report.id}/share`, { method: "DELETE" });
      updateReport(report.id, { share: null });
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Не вдалося вимкнути посилання."));
    }
  };

  const url = share ? shareUrl(share.token) : "";
  const copy = async () => {
    if (await copyText(url)) toast({ title: t("Посилання скопійовано"), body: t("Надішліть його клієнту в месенджер."), tone: "good" }, 4000);
  };
  const message = `${report.lot.year} ${report.lot.make} ${report.lot.model}: ${url}`;

  return (
    <div ref={box} className="relative">
      <Button variant="secondary" onClick={() => void create()} aria-expanded={open} disabled={!share && locked && !canOverride} title={!share && locked && !canOverride ? t("Доступно після погодження експертом") : undefined}>
        <Link2 className="size-4" /> {t("Поділитися")}
        {share && share.views > 0 && (
          <span className="rounded-full bg-good-bg px-1.5 text-xs font-semibold text-good" title={t("Переглядів клієнтом")}>
            {share.views}
          </span>
        )}
      </Button>
      {open && (
        <div role="dialog" aria-label={t("Посилання для клієнта")} className="absolute right-0 top-full z-30 mt-2 w-[min(92vw,380px)] rounded-xl border border-line bg-surface p-4 shadow-pop">
          <div className="mb-2 flex items-start justify-between gap-3">
            <p className="font-semibold">{t("Посилання для клієнта")}</p>
            <button type="button" aria-label={t("Закрити")} onClick={() => setOpen(false)} className="text-muted hover:text-ink">
              <X className="size-4" />
            </button>
          </div>
          <p className="text-xs leading-relaxed text-muted">
            {t("Сторінка з вашим логотипом: фото, висновок, ціна під ключ і ризики. Максимальна ставка, тарифи й нотатки команди клієнту не показуються.")}
          </p>
          {busy ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted">
              <span aria-hidden className="loading loading-ring loading-sm" /> {t("Створюю посилання…")}
            </p>
          ) : share ? (
            <>
              <div className="mt-3 flex gap-2">
                <input readOnly value={url} aria-label={t("Посилання")} className="input w-full !min-h-9 !text-xs" onFocus={(e) => e.currentTarget.select()} />
                <Button className="!min-h-9 !px-3" onClick={() => void copy()} aria-label={t("Копіювати посилання")}>
                  <Copy className="size-4" />
                </Button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-line2 px-2.5 py-1.5 font-semibold hover:bg-panel2">
                  <ExternalLink className="size-3.5" /> {t("Відкрити")}
                </a>
                <a href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-line2 px-2.5 py-1.5 font-semibold hover:bg-panel2">
                  <Send className="size-3.5" /> Telegram
                </a>
                <a href={`viber://forward?text=${encodeURIComponent(message)}`} className="inline-flex items-center gap-1.5 rounded-lg border border-line2 px-2.5 py-1.5 font-semibold hover:bg-panel2">
                  <Send className="size-3.5" /> Viber
                </a>
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
                <Eye className="size-3.5" />
                {share.views > 0
                  ? t("Клієнт відкривав {v0} раз(и), останній — {v1}", { v0: share.views, v1: share.viewedAt ? fmtDateTime(share.viewedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—" })
                  : t("Клієнт ще не відкривав посилання")}
              </p>
              <button type="button" onClick={() => void disable()} className="mt-3 text-xs font-semibold text-bad hover:underline">
                {t("Вимкнути посилання")}
              </button>
            </>
          ) : null}
          {error && <p role="alert" className="mt-2 text-sm text-bad">{error}</p>}
        </div>
      )}
    </div>
  );
}
