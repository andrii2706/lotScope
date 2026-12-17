import { Check, TriangleAlert, X } from "lucide-react";
import { errorTone, signedPct } from "@/lib/shared/accuracy";
import { t } from "@/lib/shared/i18n";
import type { AccuracyRow } from "@/types/accuracy";

const LOOK = {
  in: { cls: "bg-good-bg text-good", Icon: Check, label: () => t("у вилці") },
  near: { cls: "bg-warn-bg text-warn", Icon: TriangleAlert, label: () => t("поза вилкою") },
  far: { cls: "bg-bad-bg text-bad", Icon: X, label: () => t("поза ±25 %") },
};

export function ErrorChip({ row }: { row: Pick<AccuracyRow, "aiInRange" | "aiErrorPct"> }) {
  const look = LOOK[errorTone(row)];
  return (
    <span className={`badge badge-sm gap-1 border-0 font-semibold whitespace-nowrap ${look.cls}`}>
      <look.Icon className="size-3.5" aria-hidden />
      {signedPct(row.aiErrorPct)} · {look.label()}
    </span>
  );
}
