"use client";

import { fmtInt, t } from "@/lib/shared/i18n";

export interface FunnelStep {
  label: string;
  value: number;
  tone?: "good";
}

export function Funnel({ title, steps }: { title: string; steps: FunnelStep[] }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <section className="card mb-5 p-5" aria-label={title}>
      <h2 className="mb-4 text-lg font-bold">{title}</h2>
      <ol className="grid gap-4 sm:grid-cols-[repeat(var(--n),minmax(0,1fr))]" style={{ ["--n" as string]: steps.length }}>
        {steps.map((s, i) => {
          const prev = i > 0 ? steps[i - 1].value : 0;
          const share = i > 0 && prev > 0 ? Math.round((s.value / prev) * 100) : null;
          return (
            <li key={s.label} className="flex min-w-0 flex-col justify-end">
              <div className="stat p-0">
                <p className="stat-title whitespace-normal text-[13px] text-muted">{s.label}</p>
                <p className="stat-value font-display text-[26px] font-extrabold leading-tight">{fmtInt(s.value)}</p>
              </div>
              <div className="mt-2 h-24 overflow-hidden rounded-box bg-base-200 sm:h-28">
                <div
                  className={`h-full origin-bottom rounded-box ${s.tone === "good" ? "bg-success" : "bg-primary"}`}
                  style={{ transform: `scaleY(${Math.max(0.04, s.value / max)})`, opacity: s.tone === "good" ? 0.85 : 1 - i * 0.15 }}
                />
              </div>
              <p className="mt-1.5 text-xs text-muted">{share === null ? " " : t("{v0} % від попереднього кроку", { v0: share })}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
