"use client";

import { ChevronRight } from "lucide-react";
import { useId, type ReactNode } from "react";

export function FacetSection({ title, summary, open, onToggle, children }: { title: string; summary: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  const id = useId();
  return (
    <div className="border-t border-line">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-[13px] font-bold hover:bg-panel2/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
        <ChevronRight className={`size-4 shrink-0 text-faint transition-transform ${open ? "rotate-90" : ""}`} aria-hidden />
        <span className="min-w-0 flex-1">{title}</span>
        {summary && <span className="max-w-[45%] truncate text-xs font-medium text-accent-text">{summary}</span>}
      </button>
      {open && (
        <div id={id} className="px-4 pb-3">
          {children}
        </div>
      )}
    </div>
  );
}
