"use client";

import { useState } from "react";
import { FACET_PREVIEW } from "@/config/search";
import { t } from "@/lib/shared/i18n";
import type { FacetOption } from "@/types/auction";

export function CheckList({
  label,
  options,
  isOn,
  onToggle,
  text = (o) => o.label,
  radio,
  note,
}: {
  label: string;
  options: FacetOption[];
  isOn: (value: string) => boolean;
  onToggle: (value: string) => void;
  text?: (o: FacetOption) => string;
  radio?: string;
  note?: string;
}) {
  const [all, setAll] = useState(false);
  const shown = all || options.length <= FACET_PREVIEW + 1 ? options : options.filter((o, i) => i < FACET_PREVIEW || isOn(o.value));
  const hidden = options.length - shown.length;
  return (
    <div role="group" aria-label={label}>
      <ul className="space-y-0.5">
        {shown.map((o) => {
          const on = isOn(o.value);
          return (
            <li key={o.value}>
              <label className={`flex min-h-8 cursor-pointer items-center gap-2.5 rounded-md px-1 text-[13px] hover:bg-panel2/70 ${o.count === 0 && !on ? "text-faint" : ""}`}>
                <input
                  type={radio ? "radio" : "checkbox"}
                  name={radio}
                  className={radio ? "radio radio-xs radio-primary" : "checkbox checkbox-xs checkbox-primary rounded"}
                  checked={on}
                  onChange={() => onToggle(o.value)}
                />
                <span className="min-w-0 flex-1 truncate">{text(o)}</span>
                {o.count >= 0 && <span className="text-xs tabular-nums text-faint">{o.count}</span>}
              </label>
            </li>
          );
        })}
      </ul>
      {hidden > 0 && (
        <button type="button" onClick={() => setAll(true)} className="mt-1 px-1 text-xs font-semibold text-accent-text hover:underline">
          {t("Показати ще ({v0})", { v0: hidden })}
        </button>
      )}
      {all && options.length > FACET_PREVIEW + 1 && (
        <button type="button" onClick={() => setAll(false)} className="mt-1 px-1 text-xs font-semibold text-accent-text hover:underline">
          {t("Згорнути")}
        </button>
      )}
      {note && <p className="mt-1.5 px-1 text-xs text-muted">{note}</p>}
    </div>
  );
}
