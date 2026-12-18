"use client";

import { CarFront, Check, FileText, X } from "lucide-react";
import { useState } from "react";
import { moneyRange, usd } from "@/lib/shared/calc";
import { fmtDate, t } from "@/lib/shared/i18n";
import { damageText } from "@/lib/shared/lotText";
import { AUCTIONS } from "@/lib/shared/auctions";
import type { OfferDecision, PublicOffer, PublicPortal } from "@/types/portal";

export function PortalOfferCard({ offer, money, onDecide }: { offer: PublicOffer; money: PublicPortal["money"]; onDecide: (decision: OfferDecision) => Promise<string | null> }) {
  const [confirm, setConfirm] = useState<OfferDecision | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = offer.decision === null;
  const meta = [offer.auction ? AUCTIONS[offer.auction]?.label : "", offer.damage ? damageText(offer.damage) : ""].filter(Boolean).join(" · ");

  const decide = async (d: OfferDecision) => {
    setBusy(true);
    setError("");
    const failed = await onDecide(d);
    setBusy(false);
    if (failed) setError(failed);
    else setConfirm(null);
  };

  return (
    <article className="overflow-hidden rounded-xl border border-line">
      {open && (
        <div className="relative aspect-video bg-panel2">
          {offer.cover ? (
            <img src={offer.cover} alt={offer.title} className="absolute inset-0 size-full object-cover" />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-faint">
              <CarFront className="size-14" strokeWidth={1.2} />
            </span>
          )}
        </div>
      )}
      <div className="flex flex-col gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <p className="font-bold">{offer.title}</p>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
              offer.decision === "approved" ? "bg-good-bg text-good" : offer.decision === "declined" ? "bg-panel2 text-muted" : offer.bidUsd > 0 ? "bg-warn-bg text-warn" : "bg-panel2 text-muted"
            }`}
          >
            {offer.decision === "approved" ? t("погоджено") : offer.decision === "declined" ? t("не підійшло") : offer.bidUsd > 0 ? t("чекає рішення") : t("на розгляді")}
          </span>
        </div>
        {offer.demo && <p className="text-xs font-semibold text-warn">{t("Демо-звіт: приклад, а не аналіз фото цього авто.")}</p>}
        {meta && <p className="text-[13px] text-muted">{meta}</p>}
        {open && offer.totalMaxUsd > 0 && (
          <p className="text-sm">
            {t("Під ключ орієнтовно")} <strong>{moneyRange(offer.totalMinUsd, offer.totalMaxUsd, money)}</strong>
          </p>
        )}
        {offer.decision === "approved" && offer.decidedAt && (
          <p className="text-[13px] text-muted">{t("Ви погодили ставку до {v0} · {v1}", { v0: usd(offer.decidedBidUsd ?? offer.bidUsd), v1: fmtDate(offer.decidedAt, { day: "numeric", month: "long" }) })}</p>
        )}
        {offer.decision === "declined" && offer.decidedAt && <p className="text-[13px] text-muted">{t("Ви відмовились · {v0}", { v0: fmtDate(offer.decidedAt, { day: "numeric", month: "long" }) })}</p>}
        {offer.reportUrl && (
          <a href={offer.reportUrl} className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-text hover:underline">
            <FileText className="size-4" /> {t("Відкрити звіт")}
          </a>
        )}

        {open && confirm === null && (
          <div className="flex flex-col gap-2 pt-1">
            {offer.bidUsd > 0 && (
              <button type="button" onClick={() => setConfirm("approved")} className="btn btn-primary min-h-11">
                {t("Погоджую ставку до {v0}", { v0: usd(offer.bidUsd) })}
              </button>
            )}
            <button type="button" onClick={() => setConfirm("declined")} className="btn min-h-11 border-line2 bg-surface">
              {t("Не підходить")}
            </button>
          </div>
        )}
        {open && confirm && (
          <div className="rounded-lg bg-panel2 p-3" role="group" aria-label={t("Підтвердження")}>
            <p className="text-sm font-semibold">
              {confirm === "approved" ? t("Менеджер торгуватиметься за це авто не вище {v0}. Підтверджуєте?", { v0: usd(offer.bidUsd) }) : t("Менеджер більше не пропонуватиме це авто. Підтверджуєте?")}
            </p>
            <div className="mt-2 flex gap-2">
              <button type="button" disabled={busy} onClick={() => void decide(confirm)} className="btn btn-primary btn-sm min-h-10 flex-1">
                {busy ? <span className="loading loading-ring loading-sm" /> : <Check className="size-4" />} {t("Так")}
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirm(null)} className="btn btn-sm min-h-10 flex-1 border-line2 bg-surface">
                <X className="size-4" /> {t("Ні")}
              </button>
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-bad">
            {error}
          </p>
        )}
      </div>
    </article>
  );
}
