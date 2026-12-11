"use client";

import { CarFront, ExternalLink, RefreshCw, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Loader } from "@/components/ui";
import { api } from "@/lib/client/api";
import { refreshDue } from "@/lib/client/due";
import { usd } from "@/lib/shared/calc";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import { analyzeHref, auctionTime } from "@/lib/shared/lots";
import { mileageShort } from "@/lib/shared/lotText";
import type { ActiveLot } from "@/types/auction";

interface Match {
  lot: ActiveLot;
  seen: boolean;
  createdAt: string;
}

export function ClientMatches({ clientId, hasWish }: { clientId: string; hasWish: boolean }) {
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [configured, setConfigured] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    api<{ matches: Match[]; configured: boolean }>(`/api/clients/${clientId}/matches`)
      .then((d) => {
        if (!alive) return;
        setMatches(d.matches);
        setConfigured(d.configured);
        if (d.matches.some((m) => !m.seen)) void refreshDue();
      })
      .catch(() => alive && setMatches([]));
    return () => {
      alive = false;
    };
  }, [clientId]);

  const refresh = async () => {
    setBusy(true);
    setError("");
    try {
      const d = await api<{ matches: Match[]; added: number }>(`/api/clients/${clientId}/matches`, { method: "POST", body: {} });
      setMatches(d.matches);
      if (!d.added && !d.matches.length) setError(t("Зараз немає активних лотів під цей запит. Спробуйте розширити роки або пробіг."));
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!configured && !matches?.length) return null;
  return (
    <section className="card p-5">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Sparkles className="size-4 text-accent-text" /> {t("Підбір лотів")}
        </h2>
        {hasWish && configured && (
          <Button variant="ghost" onClick={() => void refresh()} disabled={busy}>
            {busy ? <span aria-hidden className="loading loading-ring loading-sm" /> : <RefreshCw className="size-4" />} {t("Оновити")}
          </Button>
        )}
      </div>
      <p className="mb-3 text-xs text-muted">{hasWish ? t("Щоранку LotScope шукає активні лоти під запит клієнта. Нові позначено крапкою.") : t("Вкажіть марку й модель у запиті клієнта, і LotScope щоранку підбиратиме лоти.")}</p>
      {error && <p className="mb-3 text-sm text-muted">{error}</p>}
      {!matches ? (
        <Loader size="sm" className="justify-start" />
      ) : matches.length === 0 ? (
        hasWish && !error && <p className="text-sm text-muted">{t("Підбору ще немає. Натисніть «Оновити».")}</p>
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {matches.map(({ lot, seen }) => {
            const time = auctionTime(lot.auctionDate);
            return (
              <li key={`${lot.auction}:${lot.lotNumber}`} className="flex gap-3 rounded-xl border border-line p-2.5">
                <span className="relative shrink-0">
                  {lot.photo ? (
                    <img src={lot.photo} alt="" className="h-16 w-20 rounded-lg object-cover" loading="lazy" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="grid h-16 w-20 place-items-center rounded-lg bg-panel2 text-faint">
                      <CarFront className="size-6" />
                    </span>
                  )}
                  {!seen && <span className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-surface bg-accent" aria-label={t("Новий")} />}
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block truncate font-semibold">{`${lot.year} ${lot.make} ${lot.model}`}</span>
                  <span className="block truncate text-xs text-muted">
                    {[lot.auction, mileageShort({ mileage: lot.odometer, mileageUnit: "mi" }), lot.currentBidUsd ? usd(lot.currentBidUsd) : ""].filter(Boolean).join(" · ")}
                  </span>
                  <span className="block truncate text-xs text-muted">{[time.date, time.left].filter(Boolean).join(" · ")}</span>
                  <span className="mt-1 flex gap-3 text-xs font-semibold">
                    <Link href={`${analyzeHref(lot)}&client=${clientId}`} className="text-accent-text hover:underline">
                      {t("Аналізувати")}
                    </Link>
                    {lot.url && (
                      <a href={lot.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-muted hover:text-ink">
                        {t("На аукціоні")} <ExternalLink className="size-3" />
                      </a>
                    )}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
