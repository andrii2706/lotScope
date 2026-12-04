"use client";

import { X } from "lucide-react";
import { groupValues, type MileUnit } from "@/components/search/summary";
import { SECTION_LABEL } from "@/config/search";
import { t } from "@/lib/shared/i18n";
import { activeGroups, clearGroup } from "@/lib/shared/search";
import type { SearchFilters } from "@/types/auction";

export function ActiveChips({ filters, unit, onChange }: { filters: SearchFilters; unit: MileUnit; onChange: (next: SearchFilters) => void }) {
  const chips = activeGroups(filters)
    .map((g) => ({ g, text: groupValues(filters, g, unit).join(", ") }))
    .filter((c) => c.text);
  if (chips.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={t("Активні фільтри")}>
      {chips.map(({ g, text }) => {
        const section = g in SECTION_LABEL ? SECTION_LABEL[g as keyof typeof SECTION_LABEL] : text;
        return (
          <li key={g}>
            <button
              type="button"
              onClick={() => onChange(clearGroup(filters, g))}
              title={section}
              aria-label={t("Прибрати фільтр «{v0}»: {v1}", { v0: section, v1: text })}
              className="inline-flex max-w-72 items-center gap-1.5 rounded-full border border-line2 bg-panel2 px-2.5 py-1 text-xs font-semibold hover:border-base-300 hover:bg-base-200"
            >
              <span className="truncate">{text}</span>
              <X className="size-3 shrink-0 text-muted" aria-hidden />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
