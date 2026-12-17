"use client";

import { Handshake } from "lucide-react";
import { useState } from "react";
import { Button, NumberInput, toast } from "@/components/ui";
import { setOfferBid } from "@/lib/client/portal";
import { useCostSettings } from "@/lib/client/rates";
import { useReports } from "@/lib/client/store";
import { calculate, usd } from "@/lib/shared/calc";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import type { ClientReportLink } from "@/types/clients";
import type { PortalOffer, PortalState } from "@/types/portal";

export function OfferBadge({ offer }: { offer: Pick<PortalOffer, "bidUsd" | "decision" | "decidedBidUsd"> | undefined }) {
  if (offer?.decision === "approved") return <span className="badge badge-soft badge-success shrink-0 font-semibold">{t("погоджено до {v0}", { v0: usd(offer.decidedBidUsd ?? offer.bidUsd) })}</span>;
  if (offer?.decision === "declined") return <span className="badge badge-soft shrink-0 font-semibold">{t("не підходить")}</span>;
  if (offer && offer.bidUsd > 0) return <span className="badge badge-soft badge-warning shrink-0 font-semibold">{t("чекає рішення")}</span>;
  return null;
}

export function OffersCard({ clientId, reports, portal, onChange }: { clientId: string; reports: ClientReportLink[]; portal: PortalState; onChange: (p: PortalState | null) => void }) {
  const stored = useReports();
  const settings = useCostSettings();
  const [draft, setDraft] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState("");

  if (!reports.length) return null;

  const save = async (reportId: string, bid: number) => {
    setBusy(reportId);
    try {
      onChange((await setOfferBid(clientId, reportId, bid)).portal);
      setDraft(({ [reportId]: _drop, ...rest }) => (void _drop, rest));
      toast({ title: bid > 0 ? t("Ставку збережено") : t("Ставку прибрано"), tone: "good" }, 2500);
    } catch (e) {
      toast({ title: t("Не вдалося зберегти."), body: userMessage(e), tone: "bad" });
    } finally {
      setBusy("");
    }
  };

  return (
    <section className="card p-5">
      <h2 className="mb-1 flex items-center gap-2 font-semibold">
        <Handshake className="size-4 text-muted" /> {t("Пропозиції клієнту")}
      </h2>
      <p className="mb-4 text-sm text-muted">
        {portal.enabled && portal.showReports
          ? t("Звіти, прив'язані до клієнта, видно в кабінеті. Ставку для погодження вписує менеджер.")
          : t("Клієнт побачить пропозиції, коли ви увімкнете кабінет і покажете в ньому звіти.")}
      </p>
      <ul className="space-y-3">
        {reports.map((r) => {
          const offer = portal.offers.find((o) => o.reportId === r.id);
          const full = stored.find((x) => x.id === r.id);
          const maxBid = full && !full.status ? calculate(full.lot, settings, full.overrides, { min: full.analysis.repairMinUsd, max: full.analysis.repairMaxUsd }).maxBidUsd ?? 0 : 0;
          const value = draft[r.id] ?? offer?.bidUsd ?? 0;
          const changed = value !== (offer?.bidUsd ?? 0);
          return (
            <li key={r.id} className="rounded-xl border border-line p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 truncate text-sm font-semibold">{r.title || t("Звіт")}</p>
                {portal.hidden[r.id] ? <span className="badge badge-soft shrink-0 font-semibold">{t("клієнт не бачить")}</span> : <OfferBadge offer={offer} />}
              </div>
              {portal.hidden[r.id] && (
                <p className="mt-1 text-xs text-muted">{portal.hidden[r.id] === "pending" ? t("Аналіз ще триває. Пропозиція з'явиться в кабінеті, коли звіт буде готовий.") : t("Чекає погодження експерта. Без нього клієнт пропозицію не побачить.")}</p>
              )}
              <div className="mt-2 flex items-end gap-2">
                <label className="min-w-0 flex-1">
                  <span className="mb-1 block text-[13px] font-medium">{t("Ставка для погодження, $")}</span>
                  <NumberInput value={value} onChange={(v) => setDraft((d) => ({ ...d, [r.id]: v }))} step={50} suffix="$" />
                </label>
                <Button variant="secondary" disabled={!changed || busy === r.id} onClick={() => void save(r.id, value)} className="shrink-0">
                  {busy === r.id ? <span className="loading loading-ring loading-sm" /> : t("Зберегти")}
                </Button>
              </div>
              {maxBid > 0 && <p className="mt-1.5 text-xs text-muted">{t("Ваша максимальна ставка за розрахунком: {v0} (клієнт її не бачить)", { v0: usd(maxBid) })}</p>}
              {offer?.decision && changed && <p className="mt-1.5 text-xs text-warn">{t("Нова ставка скине рішення клієнта, і він погодить її ще раз.")}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
