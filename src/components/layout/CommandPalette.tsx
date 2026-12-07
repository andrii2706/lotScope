"use client";

import { Contact, CornerDownLeft, FileText, MessageSquarePlus, Search, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { listClients } from "@/lib/client/clients";
import { setPaletteOpen, usePaletteOpen } from "@/lib/client/palette";
import { openQuickContact } from "@/lib/client/quickContact";
import { useReports } from "@/lib/client/store";
import { wishSummary } from "@/lib/shared/clients";
import { fmtDate, t } from "@/lib/shared/i18n";
import { VERDICT, lotTitle } from "@/lib/shared/labels";
import type { ClientSummary } from "@/types/clients";
import type { NavItem } from "@/types/ui";

interface Item {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: ReactNode;
  run: () => void;
}

export function CommandPalette({ nav, canClients }: { nav: NavItem[]; canClients: boolean }) {
  const open = usePaletteOpen();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return open ? <PaletteBody nav={nav} canClients={canClients} /> : null;
}

function PaletteBody({ nav, canClients }: { nav: NavItem[]; canClients: boolean }) {
  const router = useRouter();
  const reports = useReports();
  const [q, setQ] = useState("");
  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    window.setTimeout(() => input.current?.focus(), 10);
  }, []);

  useEffect(() => {
    if (!canClients) return;
    let alive = true;
    const id = window.setTimeout(() => {
      listClients({ q: q.trim() })
        .then((d) => alive && setClients(d.clients.slice(0, 6)))
        .catch(() => alive && setClients([]));
    }, q ? 200 : 0);
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [q, canClients]);

  const items = useMemo<Item[]>(() => {
    const needle = q.trim().toLowerCase();
    const go = (href: string) => () => {
      setPaletteOpen(false);
      router.push(href);
    };
    const cmds: Item[] = [
      ...nav.map((n) => ({ id: `nav:${n.href}`, group: t("Перейти"), label: n.label, icon: <n.icon className="size-4" />, run: go(n.href) })),
      ...(canClients ? [{ id: "quick", group: t("Дії"), label: t("Записати контакт з клієнтом"), icon: <MessageSquarePlus className="size-4" />, run: () => (setPaletteOpen(false), openQuickContact()) }] : []),
      { id: "me", group: t("Перейти"), label: t("Мій профіль і сповіщення"), icon: <UserRound className="size-4" />, run: go("/me") },
    ].filter((c) => !needle || c.label.toLowerCase().includes(needle));
    const reps: Item[] = reports
      .filter((r) => !needle || `${lotTitle(r.lot)} ${r.lot.lotNumber} ${r.lot.vin} ${r.clientName ?? ""} ${r.authorName ?? ""}`.toLowerCase().includes(needle))
      .slice(0, needle ? 8 : 4)
      .map((r) => ({
        id: `r:${r.id}`,
        group: t("Звіти"),
        label: lotTitle(r.lot),
        hint: [r.lot.lotNumber, r.status ? t("аналіз триває") : (VERDICT[r.analysis.verdict] ?? VERDICT.caution).label, fmtDate(r.createdAt, { day: "numeric", month: "short" })].filter(Boolean).join(" · "),
        icon: <FileText className="size-4" />,
        run: go(`/report/${r.id}`),
      }));
    const cls: Item[] = clients.map((c) => ({
      id: `c:${c.id}`,
      group: t("Клієнти"),
      label: c.name,
      hint: [c.phone, wishSummary(c.wish)].filter(Boolean).join(" · "),
      icon: <Contact className="size-4" />,
      run: go(`/clients/${c.id}`),
    }));
    return needle ? [...cls, ...reps, ...cmds] : [...cmds, ...reps, ...cls];
  }, [q, nav, reports, clients, router, canClients]);

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const pick = Math.min(active, Math.max(0, items.length - 1));

  return (
    <div className="no-print modal modal-open modal-top z-50 items-start pt-[12vh]" onPointerDown={(e) => e.target === e.currentTarget && setPaletteOpen(false)}>
      <div role="dialog" aria-modal="true" aria-label={t("Швидкий пошук")} className="modal-box mx-auto w-[calc(100%-1.5rem)] max-w-xl overflow-hidden rounded-box border border-base-300 p-0">
        <div className="flex items-center gap-2 border-b border-line px-4">
          <Search className="size-4 text-faint" />
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={items[pick] ? `palette-${pick}` : undefined}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") setPaletteOpen(false);
              else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(items.length - 1, a + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                items[pick]?.run();
              }
            }}
            placeholder={t("Звіт, VIN, лот, клієнт або розділ")}
            className="h-14 w-full bg-transparent text-[15px] outline-none placeholder:text-faint"
          />
          <kbd className="hidden rounded border border-line2 px-1.5 text-[11px] text-muted sm:block">Esc</kbd>
        </div>
        <ul ref={list} id="palette-list" role="listbox" className="max-h-[56vh] overflow-y-auto p-2">
          {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">{t("Нічого не знайдено")}</li>}
          {items.map((it, i) => (
            <li key={it.id} role="presentation">
              {(i === 0 || items[i - 1].group !== it.group) && <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-faint">{it.group}</p>}
              <button
                id={`palette-${i}`}
                data-index={i}
                type="button"
                role="option"
                aria-selected={i === pick}
                onMouseMove={() => setActive(i)}
                onClick={it.run}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${i === pick ? "bg-panel2" : ""}`}
              >
                <span className="text-muted">{it.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{it.label}</span>
                  {it.hint && <span className="block truncate text-xs text-muted">{it.hint}</span>}
                </span>
                {i === pick && <CornerDownLeft className="size-3.5 text-faint" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
