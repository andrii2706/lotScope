"use client";

import { Gauge, ScanSearch } from "lucide-react";
import { useSyncExternalStore } from "react";
import { hostOf, poweredByLink } from "@/lib/shared/refCode";
import { t } from "@/lib/shared/i18n";

const noSubscribe = () => () => {};
const browserOrigin = () => window.location.origin;
const serverOrigin = () => "";

export function PoweredBy({ refCode, pl = false, className = "" }: { refCode: string; pl?: boolean; className?: string }) {
  const origin = useSyncExternalStore(noSubscribe, browserOrigin, serverOrigin);
  if (!origin) return null;
  const host = hostOf(origin);
  return (
    <a
      href={poweredByLink(origin, refCode)}
      target="_blank"
      rel="noopener"
      className={`powered-by inline-flex items-center gap-2 text-xs text-muted no-underline hover:text-ink ${className}`}
    >
      <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded-[6px] ${pl ? "bg-[#ff7a1a] text-[#0b0d10]" : "bg-[#c8f542] text-[#121417]"}`}>
        {pl ? <Gauge className="size-3" /> : <ScanSearch className="size-3" />}
      </span>
      <span>
        {t("Зроблено в")} <span className="font-semibold text-ink">LotScope</span>
        {host ? ` · ${host}` : ""}
      </span>
    </a>
  );
}
