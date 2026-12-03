"use client";

import { Gauge, ScanSearch } from "lucide-react";
import Link from "next/link";
import { useLang } from "@/lib/client/lang";

export function Logo({ onDark = false, compact = false, href = "/" }: { onDark?: boolean; compact?: boolean; href?: string }) {
  const pl = useLang() === "pl";
  return (
    <Link href={href} aria-label="LotScope" className={`flex items-center gap-2.5 ${compact ? "" : "px-2"} ${onDark ? "text-white" : ""}`}>
      <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-[9px] ${pl ? "bg-[#ff7a1a] text-[#0b0d10]" : "bg-[#c8f542] text-[#121417]"}`}>
        {pl ? <Gauge className="size-[18px]" strokeWidth={2.4} /> : <ScanSearch className="size-[18px]" strokeWidth={2.2} />}
      </span>
      {compact ? null : pl ? (
        <span className="flex items-center gap-2">
          <span className="font-['Barlow_Condensed'] text-[19px] font-bold uppercase tracking-[0.08em]">LotScope</span>
          <span className={`rounded-[3px] border px-1.5 py-px font-mono text-[10px] font-semibold ${onDark ? "border-[#ff7a1a] text-[#ff9a4d]" : "border-accent text-accent-text"}`}>PL</span>
        </span>
      ) : (
        <span className="font-display text-[17px] font-extrabold tracking-tight">LotScope</span>
      )}
    </Link>
  );
}
