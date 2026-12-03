"use client";

import { fmtInt } from "@/lib/shared/i18n";

export interface BarItem {
  key: string;
  label: string;
  value: number;
  hint?: string;
}

export function BarList({ items, color = "var(--series-1)", empty }: { items: BarItem[]; color?: string; empty: string }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  if (!items.length || max === 0) return <p className="py-4 text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.key} title={i.hint ? `${i.label}: ${i.hint}` : `${i.label}: ${i.value}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{i.label}</span>
            <span className="shrink-0 font-semibold tabular-nums">
              {fmtInt(i.value)}
              {i.hint && <span className="ml-1.5 text-xs font-medium text-muted">{i.hint}</span>}
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-panel2">
            <div className="h-full rounded-full" style={{ width: `${(i.value / max) * 100}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
