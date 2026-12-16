import { ShieldCheck } from "lucide-react";
import { fmtDate, t } from "@/lib/shared/i18n";
import type { Approval } from "@/types/report";

export function ApprovalBadge({ approval, className = "" }: { approval: Approval | null; className?: string }) {
  if (!approval) return null;
  return (
    <p className={`avoid-break inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl border border-good/30 bg-good-bg px-3.5 py-2 text-sm text-good ${className}`}>
      <ShieldCheck className="size-4 shrink-0" />
      <span className="font-semibold">{t("Оцінку погодив експерт СТО")}</span>
      <span className="text-ink/80">
        {approval.by} · {fmtDate(approval.at, { day: "numeric", month: "long", year: "numeric" })}
      </span>
    </p>
  );
}
