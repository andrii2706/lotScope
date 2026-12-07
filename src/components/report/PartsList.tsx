"use client";

import { Image as ImageIcon } from "lucide-react";
import { moneyRange, type Money } from "@/lib/shared/calc";
import { ACTION, CONFIDENCE } from "@/lib/shared/labels";
import type { DamagedPart } from "@/types/report";
import { ACTION_STYLE, LEVEL_DOTS } from "./reportStyles";
import { t } from "@/lib/shared/i18n";

export function PartsList({
  parts,
  money,
  photoCount,
  focus,
  onPhoto,
}: {
  parts: DamagedPart[];
  money: Money;
  photoCount: number;
  focus: number | null;
  onPhoto: (photo: number, part: number) => void;
}) {
  return (
    <ul className="card px-5 py-1.5 sm:px-6">
      {parts.map((part, i) => {
        const photos = (part.photos ?? []).filter((n) => n >= 1 && n <= photoCount);
        return (
          <li
            key={i}
            className={`grid items-center gap-x-4 gap-y-2 border-b border-line py-3.5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_6.5rem_5.5rem_7.5rem] ${focus === i ? "-mx-3 rounded-lg bg-panel2 px-3" : ""}`}
          >
            <div className="min-w-0">
              <p className="font-bold leading-snug">{part.part}</p>
              {part.note && <p className="mt-0.5 text-[13px] leading-snug text-muted">{part.note}</p>}
              {photos.length > 0 && (
                <p className="no-print mt-1.5 flex flex-wrap items-center gap-1.5">
                  <ImageIcon aria-hidden className="size-3.5 text-faint" />
                  {photos.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onPhoto(n, i)}
                      aria-label={t("Показати фото {v0}, де видно «{v1}»", { v0: n, v1: part.part })}
                      className="grid h-6 min-w-6 place-items-center rounded-md bg-surface px-1.5 text-[11px] font-semibold ring-1 ring-line2 transition hover:bg-accent hover:text-accent-ink"
                    >
                      {n}
                    </button>
                  ))}
                </p>
              )}
            </div>
            <div className="flex items-center gap-4 sm:contents">
              <span className={`justify-self-start rounded-full px-2.5 py-1 text-xs font-semibold ${ACTION_STYLE[part.action]}`}>{ACTION[part.action]}</span>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted" title={t("Впевненість оцінки")}>
                <span aria-hidden className="flex gap-[3px]">
                  {[1, 2, 3].map((n) => (
                    <span key={n} className={`size-1.5 rounded-full ${n <= LEVEL_DOTS[part.confidence] ? "bg-ink" : "bg-line2"}`} />
                  ))}
                </span>
                {CONFIDENCE[part.confidence]}
              </span>
              <span className="ml-auto whitespace-nowrap text-right text-[15px] font-semibold sm:ml-0">{moneyRange(part.costMinUsd, part.costMaxUsd, money)}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
