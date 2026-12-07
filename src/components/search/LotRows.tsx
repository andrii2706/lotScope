import { DamageLine, KeysAirbags, LotHeading, LotPhoto, AnalyzeLink, bidText, docText, mileage } from "@/components/search/LotParts";
import { StartStatus } from "@/components/search/StartStatus";
import type { MileUnit } from "@/components/search/summary";
import { usd } from "@/lib/shared/calc";
import { t } from "@/lib/shared/i18n";
import { auctionTime } from "@/lib/shared/lots";
import type { ActiveLot } from "@/types/auction";

const key = (lot: ActiveLot, i: number) => `${lot.auction}-${lot.lotNumber}-${i}`;

export function LotRows({ lots, unit, clientId }: { lots: ActiveLot[]; unit: MileUnit; clientId: string }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[720px] text-[13px]">
          <thead>
            <tr className="whitespace-nowrap border-y border-line text-left text-[11px] uppercase tracking-wider text-muted">
              <th className="px-3 py-2.5 font-bold">
                <span className="sr-only">{t("Фото")}</span>
              </th>
              <th className="px-1.5 py-2.5 font-bold">{t("Авто")}</th>
              <th className="px-1.5 py-2.5 font-bold">{t("Документ · збиток")}</th>
              <th className="px-1.5 py-2.5 font-bold">{t("Запуск")}</th>
              <th className="px-1.5 py-2.5 font-bold">{t("Пробіг · ACV")}</th>
              <th className="px-1.5 py-2.5 font-bold">{t("Торги")}</th>
              <th className="px-3 py-2.5 text-right font-bold">{t("Ставка")}</th>
            </tr>
          </thead>
          <tbody>
            {lots.map((lot, i) => {
              const time = auctionTime(lot.auctionDate);
              return (
                <tr key={key(lot, i)} className="border-b border-line align-top last:border-b-0 hover:bg-panel2/60">
                  <td className="py-3 pl-3 pr-1.5">
                    <LotPhoto lot={lot} className="h-14 w-20" />
                  </td>
                  <td className="min-w-32 max-w-52 px-1.5 py-3">
                    <LotHeading lot={lot} />
                  </td>
                  <td className="min-w-28 max-w-36 px-1.5 py-3">
                    <span className="block font-medium">{docText(lot) || "—"}</span>
                    <DamageLine lot={lot} />
                  </td>
                  <td className="max-w-36 px-1.5 py-3">
                    <StartStatus lot={lot} />
                    <KeysAirbags lot={lot} />
                  </td>
                  <td className="whitespace-nowrap px-1.5 py-3">
                    <span className="block font-medium tabular-nums">{mileage(lot, unit)}</span>
                    {lot.acvUsd > 0 && <span className="block text-xs text-muted tabular-nums">ACV {usd(lot.acvUsd)}</span>}
                  </td>
                  <td className="max-w-32 px-1.5 py-3">
                    <span className={`block font-medium ${Number.isFinite(Date.parse(lot.auctionDate)) ? "whitespace-nowrap" : ""}`}>{time.date}</span>
                    {time.left && <span className="block text-xs font-medium text-warn">{time.left}</span>}
                  </td>
                  <td className="py-3 pl-1.5 pr-3 text-right">
                    <b className="block font-display text-base tabular-nums">{bidText(lot)}</b>
                    {lot.buyNowUsd > 0 && <span className="block text-xs font-semibold text-good">Buy Now {usd(lot.buyNowUsd)}</span>}
                    <AnalyzeLink lot={lot} clientId={clientId} className="mt-2" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-line border-t border-line md:hidden">
        {lots.map((lot, i) => {
          const time = auctionTime(lot.auctionDate);
          return (
            <li key={key(lot, i)} className="flex gap-3 px-4 py-3">
              <LotPhoto lot={lot} className="h-16 w-22" />
              <div className="min-w-0 flex-1 space-y-1 text-[13px]">
                <LotHeading lot={lot} />
                <p className="font-medium">{docText(lot) || "—"}</p>
                <DamageLine lot={lot} />
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                  <StartStatus lot={lot} />
                  <span className="tabular-nums text-muted">{mileage(lot, unit)}</span>
                  {lot.acvUsd > 0 && <span className="tabular-nums text-muted">ACV {usd(lot.acvUsd)}</span>}
                </div>
                <div className="flex flex-wrap gap-x-3">
                  <KeysAirbags lot={lot} inline />
                </div>
                <div className="flex items-end justify-between gap-2 pt-1">
                  <div>
                    <b className="block font-display text-base tabular-nums">{bidText(lot)}</b>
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
    </>
  );
}
