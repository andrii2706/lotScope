"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { fmtInt } from "@/lib/shared/i18n";

export interface LineSeries {
  key: string;
  label: string;
  values: number[];
}

const H = 220;
const PAD = { top: 12, right: 12, bottom: 26, left: 34 };

function niceMax(v: number): number {
  if (v <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const step = [1, 2, 2.5, 5, 10].map((s) => s * pow).find((s) => s * 4 >= v) ?? pow * 10;
  return step * 4;
}

export function LineChart({ title, labels, series, formatLabel }: { title: string; labels: string[]; series: LineSeries[]; formatLabel: (key: string) => string }) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setW(Math.max(260, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const max = useMemo(() => niceMax(Math.max(0, ...series.flatMap((s) => s.values))), [series]);
  const n = labels.length;
  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v: number) => PAD.top + ih - (v / max) * ih;
  const ticks = [0, 1, 2, 3, 4].map((k) => (max / 4) * k);
  const every = Math.max(1, Math.ceil(n / Math.max(3, Math.floor(W / 90))));
  const total = series.map((s) => s.values.reduce((a, b) => a + b, 0));

  function move(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = n <= 1 ? 0 : Math.round(((px - PAD.left) / iw) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  }

  return (
    <figure className="min-w-0">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-semibold">{title}</span>
        {series.length > 1 && (
          <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            {series.map((s, i) => (
              <span key={s.key} className="inline-flex items-center gap-1.5">
                <span className="h-[3px] w-4 rounded-full" style={{ background: `var(--series-${i + 1})` }} />
                {s.label} · <span className="font-semibold text-ink tabular-nums">{fmtInt(total[i])}</span>
              </span>
            ))}
          </span>
        )}
      </figcaption>
      <div ref={box} className="relative mt-3">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block h-auto w-full touch-none select-none"
          role="img"
          aria-labelledby={`${id}-desc`}
          onPointerMove={move}
          onPointerDown={move}
          onPointerLeave={() => setHover(null)}
        >
          <desc id={`${id}-desc`}>{`${title}: ${series.map((s, i) => `${s.label} ${total[i]}`).join(", ")}`}</desc>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} />
              <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--faint)">
                {fmtInt(v)}
              </text>
            </g>
          ))}
          {labels.map((l, i) =>
            i % every === 0 || i === n - 1 ? (
              <text key={l} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize={11} fill="var(--faint)">
                {formatLabel(l)}
              </text>
            ) : null,
          )}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + ih} stroke="var(--line-2)" strokeWidth={1} />}
          {series.map((s, si) => (
            <g key={s.key}>
              <polyline
                fill="none"
                stroke={`var(--series-${si + 1})`}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
              />
              {n <= 31 &&
                s.values.map((v, i) => (v > 0 || hover === i ? <circle key={i} cx={x(i)} cy={y(v)} r={hover === i ? 4.5 : 3} fill={`var(--series-${si + 1})`} stroke="var(--surface)" strokeWidth={2} /> : null))}
            </g>
          ))}
        </svg>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 min-w-36 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg"
            style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${x(hover) > W * 0.6 ? "calc(-100% - 10px)" : "10px"})` }}
          >
            <p className="mb-1 font-semibold">{formatLabel(labels[hover])}</p>
            {series.map((s, si) => (
              <p key={s.key} className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-muted">
                  <span className="size-2 rounded-full" style={{ background: `var(--series-${si + 1})` }} />
                  {s.label}
                </span>
                <span className="font-semibold tabular-nums">{fmtInt(s.values[hover])}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}
