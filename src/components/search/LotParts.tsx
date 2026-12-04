import { ArrowRight, CarFront, ExternalLink, MapPin } from "lucide-react";
import Link from "next/link";
import { milesIn, type MileUnit } from "@/components/search/summary";
import { TITLE_LABEL } from "@/config/search";
import { AUCTIONS } from "@/lib/shared/auctions";
import { usd } from "@/lib/shared/calc";
import { t } from "@/lib/shared/i18n";
import { analyzeHref } from "@/lib/shared/lots";
import { NOT_ACTUAL_MILES, damageText } from "@/lib/shared/lotText";
import { airbagsOf, lotTitleState, titleGroup } from "@/lib/shared/search";
import type { ActiveLot } from "@/types/auction";

export const lotTitle = (lot: ActiveLot) => [lot.year || "", lot.make, lot.model].filter(Boolean).join(" ") || t("Авто");

export function LotPhoto({ lot, className = "h-14 w-20" }: { lot: ActiveLot; className?: string }) {
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-lg bg-panel2 ${className}`}>
      {lot.photo ? (
        <img src={lot.photo} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
      ) : (
        <span className="grid size-full place-items-center text-faint">
          <CarFront className="size-6" aria-hidden />
        </span>
      )}
      <span className="absolute left-1 top-1 rounded px-1.5 py-px text-[10px] font-semibold text-white" style={{ background: AUCTIONS[lot.auction].color }}>
        {AUCTIONS[lot.auction].short}
      </span>
    </div>
  );
}

export function LotHeading({ lot }: { lot: ActiveLot }) {
  return (
    <div className="min-w-0">
      <p className="font-semibold leading-snug">{lotTitle(lot)}</p>
      <p className="flex flex-wrap items-center gap-x-1.5 font-mono text-xs text-muted">
        {lot.lotNumber && <span>#{lot.lotNumber}</span>}
        {lot.url && (
          <a href={lot.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 whitespace-nowrap font-sans font-medium text-accent-text hover:underline">
            {t("на")} {AUCTIONS[lot.auction].short} <ExternalLink className="size-3" aria-hidden />
          </a>
        )}
      </p>
      {lot.location && (
        <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
          <MapPin className="size-3 shrink-0" aria-hidden /> {lot.location}
        </p>
      )}
    </div>
  );
}

export function docText(lot: ActiveLot): string {
  const group = titleGroup(lot.titleType);
  const doc = group ? TITLE_LABEL[group] : lot.titleType;
  return [doc, lotTitleState(lot)].filter(Boolean).join(" · ");
}

export function DamageLine({ lot }: { lot: ActiveLot }) {
  const parts = [lot.primaryDamage, lot.lossType].filter(Boolean);
  if (!parts.length) return null;
  return (
    <span className="block text-xs text-muted" title={damageText(lot.primaryDamage) || undefined}>
      {parts.join(" · ")}
    </span>
  );
}

export function KeysAirbags({ lot, inline }: { lot: ActiveLot; inline?: boolean }) {
  const bags = airbagsOf(lot.airbags);
  const cls = inline ? "whitespace-nowrap text-xs text-muted" : "block text-xs text-muted";
  return (
    <>
      {lot.keys !== null && lot.keys !== undefined && <span className={cls}>{lot.keys ? t("ключі є") : t("ключів немає")}</span>}
      {bags && <span className={cls}>{bags === "intact" ? t("подушки цілі") : t("подушки спрацювали")}</span>}
    </>
  );
}

export function mileage(lot: ActiveLot, unit: MileUnit): string {
  if (!lot.odometer) return "—";
  if (lot.odometer <= NOT_ACTUAL_MILES) return t("пробіг не вказано");
  return milesIn(lot.odometer, unit);
}

export function AnalyzeLink({ lot, clientId, className = "" }: { lot: ActiveLot; clientId: string; className?: string }) {
  return (
    <Link
      href={`${analyzeHref(lot)}${clientId ? `&client=${encodeURIComponent(clientId)}` : ""}`}
      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] bg-accent px-3.5 text-sm font-semibold text-accent-ink transition hover:brightness-110 ${className}`}
    >
      {t("Аналіз")} <ArrowRight className="size-4" aria-hidden />
    </Link>
  );
}

export const bidText = (lot: ActiveLot) => (lot.currentBidUsd ? usd(lot.currentBidUsd) : "—");
