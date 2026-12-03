import type { ReactNode } from "react";

export function StatTile({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div className="card">
      <div className="stat px-5 py-4">
        <p className="stat-title text-[13px] font-medium text-muted">{label}</p>
        <p className="stat-value font-display text-[28px] font-extrabold leading-tight">{value}</p>
        <p className="stat-desc whitespace-normal text-xs text-muted">{children}</p>
      </div>
    </div>
  );
}
