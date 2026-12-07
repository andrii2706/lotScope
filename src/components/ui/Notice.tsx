"use client";

import { CircleAlert, CircleCheck, Info } from "lucide-react";
import type { ReactNode } from "react";

const TONE = { warn: "alert-warning", bad: "alert-error", good: "alert-success", info: "alert-info" };

export function Notice({ tone, title, children }: { tone: "warn" | "bad" | "good" | "info"; title?: string; children: ReactNode }) {
  const Icon = { warn: CircleAlert, bad: CircleAlert, good: CircleCheck, info: Info }[tone];
  return (
    <div role="status" className={`alert alert-soft items-start rounded-xl border text-sm ${TONE[tone]}`}>
      <Icon className="mt-0.5 size-5 shrink-0" strokeWidth={2.2} />
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <div className="leading-relaxed text-base-content/80">{children}</div>
      </div>
    </div>
  );
}
