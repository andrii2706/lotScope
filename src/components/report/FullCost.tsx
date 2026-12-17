import { Camera, Gavel } from "lucide-react";
import { Block } from "@/components/report/ReportBlocks";
import { money, usd } from "@/lib/shared/calc";
import { t } from "@/lib/shared/i18n";
import type { FullCost as FullCostData } from "@/types/guest";
import type { PublicReport } from "@/types/report";

export function FullCost({ full, cost }: { full: FullCostData; cost: PublicReport["cost"] }) {
  return (
    <>
      <Block title={t("Максимальна ставка")}>
        <div className="card flex items-start gap-3 p-5 sm:p-6">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-panel2 text-muted">
            <Gavel className="size-5" />
          </span>
          {full.maxBidUsd !== null && cost.marketPriceUsd > 0 ? (
            <div>
              <p className="text-2xl font-bold">{usd(full.maxBidUsd)}</p>
              <p className="mt-1 text-sm text-muted">{t("Найвища ставка, за якої ціна під ключ із верхньою межею ремонту лишається вигідною проти ринку.")}</p>
            </div>
          ) : (
            <p className="text-sm text-muted">{t("Ціни на ринку для цього авто немає, тому максимальну ставку не пораховано. Порівняйте ціну під ключ з оголошеннями про продаж.")}</p>
          )}
        </div>
      </Block>

      <Block title={t("Усі статті витрат")}>
        <div className="card divide-y divide-base-300 p-0">
          {full.groups.map((g) => (
            <section key={g.title} className="p-5 sm:p-6">
              <h3 className="flex justify-between gap-3 text-sm font-semibold">
                <span>{t(g.title)}</span>
                <span>{money(g.subtotal, cost)}</span>
              </h3>
              <dl className="mt-2 space-y-1.5 text-sm">
                {g.lines.map((l) => (
                  <div key={l.label} className="flex justify-between gap-3">
                    <dt className="text-muted">{t(l.label)}</dt>
                    <dd className="font-medium">{money(l.usd, cost)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </Block>

      {full.missingViews.length > 0 && (
        <Block title={t("Чого не видно на фото")}>
          <ul className="card space-y-2 p-5 text-sm sm:p-6">
            {full.missingViews.map((v) => (
              <li key={v} className="flex gap-2">
                <Camera className="mt-0.5 size-4 shrink-0 text-muted" /> {v}
              </li>
            ))}
          </ul>
        </Block>
      )}
    </>
  );
}
