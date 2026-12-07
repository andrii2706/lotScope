import { AnalyzeLink, LotHeading, LotPhoto, bidText } from "@/components/search/LotParts";
import { RunBadge } from "@/components/search/RunBadge";
import type { MileUnit } from "@/components/search/summary";
import { mileage } from "@/components/search/LotParts";
import { usd } from "@/lib/shared/calc";
import { t } from "@/lib/shared/i18n";
import { auctionTime } from "@/lib/shared/lots";
import { damageText, titleText } from "@/lib/shared/lotText";
import type { ActiveLot } from "@/types/auction";

export function LotCards({ lots, unit, clientId }: { lots: ActiveLot[]; unit: MileUnit; clientId: string }) {
  return (
    <ul className="grid gap-3 border-t border-line p-3 sm:grid-cols-2 2xl:grid-cols-3">
      {lots.map((lot, i) => {
        const time = auctionTime(lot.auctionDate);
        const tags = [...new Set([damageText(lot.primaryDamage), damageText(lot.secondaryDamage), titleText(lot.titleType)].filter(Boolean))];
        return (
          <li key={`${lot.auction}-${lot.lotNumber}-${i}`} className="flex flex-col overflow-hidden rounded-xl border border-line bg-base-100">
            <LotPhoto lot={lot} className="aspect-[16/10] w-full rounded-none" />
            <div className="flex flex-1 flex-col gap-2 p-3 text-[13px]">
              <LotHeading lot={lot} />
              <div className="flex flex-wrap gap-1">
                {tags.map((tag) => (
                  <span key={tag} className="rounded-full bg-panel2 px-2 py-0.5 text-xs font-medium">
                    {tag}
                  </span>
                ))}
                <RunBadge status={lot.runStatus} />
                {lot.buyNowUsd > 0 && <span className="badge badge-soft badge-success badge-sm font-semibold">{t("Купити зараз")} {usd(lot.buyNowUsd)}</span>}
                {lot.keys === false && <span className="badge badge-soft badge-warning badge-sm">{t("без ключів")}</span>}
              </div>
              <p className="text-xs text-muted">
                <span className="tabular-nums">{mileage(lot, unit)}</span>
                {lot.acvUsd > 0 && <span className="tabular-nums"> · ACV {usd(lot.acvUsd)}</span>}
              </p>
              <div className="mt-auto flex items-end justify-between gap-2 pt-1">
                <div>
                  <b className="block font-display text-lg tabular-nums">{bidText(lot)}</b>
                  <span className="block text-xs text-muted">
                    {time.date}
                    {time.left && <span className="font-medium text-warn"> · {time.left}</span>}
                  </span>
                </div>
                <AnalyzeLink lot={lot} clientId={clientId} />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
