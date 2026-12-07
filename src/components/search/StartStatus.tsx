import { CircleCheck, CircleHelp, CircleX, TriangleAlert, Zap } from "lucide-react";
import { START_LABEL } from "@/config/search";
import { lotStart } from "@/lib/shared/search";
import { t } from "@/lib/shared/i18n";
import type { ActiveLot } from "@/types/auction";

const LOOK = {
  run_drive: { Icon: CircleCheck, cls: "text-good" },
  starts: { Icon: TriangleAlert, cls: "text-warn" },
  stationary: { Icon: CircleX, cls: "text-bad" },
  esp: { Icon: Zap, cls: "text-warn" },
  unknown: { Icon: CircleHelp, cls: "text-faint" },
};

export function StartStatus({ lot }: { lot: ActiveLot }) {
  const code = lotStart(lot);
  const { Icon, cls } = LOOK[code];
  const label = code === "unknown" ? lot.runStatus || t("Запуск не вказано") : START_LABEL[code];
  return (
    <span title={lot.runStatus || undefined} className={`inline-flex items-center gap-1 font-semibold ${code === "run_drive" || code === "starts" || code === "stationary" ? "whitespace-nowrap" : ""} ${cls}`}>
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {label}
    </span>
  );
}
