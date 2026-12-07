"use client";

import { CircleAlert, CircleCheck, Eye, ScanEye } from "lucide-react";
import { photoCheckRows, type CheckStatus } from "@/lib/shared/odometer";
import type { Analysis, LotInput } from "@/types/report";
import { L, t } from "@/lib/shared/i18n";

const STATUS: Record<CheckStatus, string> = L({
  filled: "внесено з фото",
  match: "збігається",
  conflict: "не збігається",
  unseen: "на фото не видно",
});

const STATUS_STYLE: Record<CheckStatus, string> = {
  filled: "bg-primary/10 text-accent-text",
  match: "bg-good-bg text-good",
  conflict: "bg-bad-bg text-bad",
  unseen: "bg-panel2 text-muted",
};

const FIELD: Record<"mileage" | "vin", string> = L({ mileage: "Пробіг", vin: "VIN" });

function StatusPill({ status }: { status: CheckStatus }) {
  const Icon = status === "conflict" ? CircleAlert : status === "filled" ? ScanEye : CircleCheck;
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`}>
      <Icon className="size-3.5" />
      {STATUS[status]}
    </span>
  );
}

export function PhotoCheck({
  lot,
  analysis,
  onPeek,
  print,
}: {
  lot: LotInput;
  analysis: Pick<Analysis, "odometerOnPhoto" | "vinOnPhoto">;
  onPeek?: (index: number) => void;
  print?: boolean;
}) {
  const rows = photoCheckRows(lot, analysis);
  if (rows.length === 0) return null;

  if (print) {
    return (
      <section className="avoid-break mt-5">
        <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-muted">{t("Звірка оголошення з фото")}</h2>
        <table className="mt-2 w-full text-sm">
          <tbody>
            {rows.map((row) => (
              <tr key={row.field} className="border-t border-line">
                <td className="py-1.5 pr-3 font-bold">{FIELD[row.field]}</td>
                <td className={`py-1.5 pr-3 ${row.field === "vin" && row.status !== "filled" ? "font-mono text-xs" : ""}`}>{t("в оголошенні: {v0}", { v0: row.listing })}</td>
                <td className={`py-1.5 pr-3 ${row.field === "vin" ? "font-mono text-xs" : ""}`}>
                  {t("на фото: {v0}", { v0: row.photo })}
                  {row.photoNo ? ` (${t("фото №{v0}", { v0: row.photoNo })})` : ""}
                </td>
                <td className="py-1.5 text-right font-semibold">{STATUS[row.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    );
  }

  return (
    <div className="card overflow-x-auto p-5 sm:p-6">
      <table className="w-full min-w-[34rem] text-sm">
        <thead>
          <tr className="text-left text-xs font-semibold uppercase tracking-wider text-muted">
            <th className="pb-2 pr-4 font-semibold">
              <span className="sr-only">{t("Поле")}</span>
            </th>
            <th className="pb-2 pr-4 font-semibold">{t("В оголошенні")}</th>
            <th className="pb-2 pr-4 font-semibold">{t("На фото")}</th>
            <th className="pb-2 font-semibold">
              <span className="sr-only">{t("Результат")}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.field} className="border-t border-line align-middle">
              <th scope="row" className="py-3 pr-4 text-left font-semibold">
                {FIELD[row.field]}
              </th>
              <td className={`py-3 pr-4 ${row.status === "filled" ? "text-muted" : row.field === "vin" ? "font-mono text-[13px]" : ""}`}>{row.listing}</td>
              <td className="py-3 pr-4">
                <span className={row.field === "vin" ? "font-mono text-[13px]" : ""}>{row.photo}</span>
                {row.photoNo > 0 && onPeek && (
                  <button
                    type="button"
                    onClick={() => onPeek(row.photoNo - 1)}
                    className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
                  >
                    <Eye className="size-3.5" />
                    {t("фото №{v0}", { v0: row.photoNo })}
                  </button>
                )}
              </td>
              <td className="py-3">
                <StatusPill status={row.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted">{t("Пробіг і VIN звіряє програма: різниця пробігу понад 10 % або інший VIN завжди потрапляє в ризики звіту.")}</p>
    </div>
  );
}
