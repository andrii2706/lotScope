"use client";

import { ChevronLeft, ChevronRight, MessageSquarePlus } from "lucide-react";
import { ContactBadge } from "./ContactBadge";
import { LOST_REASON_LABEL } from "@/lib/shared/outcome";
import { openQuickContact } from "@/lib/client/quickContact";
import Link from "next/link";
import { useState } from "react";
import { CLIENT_STATUSES, STATUS_LABEL, isOverdue, wishSummary } from "@/lib/shared/clients";
import { fmtInt, t } from "@/lib/shared/i18n";
import type { ClientStatus, ClientSummary } from "@/types/clients";

export function ClientBoard({ clients, onMove }: { clients: ClientSummary[]; onMove: (id: string, status: ClientStatus) => void }) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<ClientStatus | null>(null);

  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
      <div className="grid min-w-max auto-cols-[minmax(240px,1fr)] grid-flow-col gap-3">
        {CLIENT_STATUSES.map((status, col) => {
          const items = clients.filter((c) => c.status === status);
          return (
            <section
              key={status}
              aria-label={STATUS_LABEL[status]}
              onDragOver={(e) => {
                if (!dragging) return;
                e.preventDefault();
                setOver(status);
              }}
              onDragLeave={() => setOver((s) => (s === status ? null : s))}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/plain") || dragging;
                setOver(null);
                setDragging(null);
                if (id) onMove(id, status);
              }}
              className={`flex min-h-64 w-[260px] flex-col rounded-xl border p-2 transition ${over === status ? "border-accent-text bg-accent-text/[0.06]" : "border-line bg-panel2/60"}`}
            >
              <h3 className="flex items-center justify-between px-1.5 pb-2 pt-1 text-sm font-semibold">
                {STATUS_LABEL[status]}
                <span className="rounded-full bg-surface px-2 text-xs font-semibold text-muted">{items.length}</span>
              </h3>
              <ul className="flex flex-1 flex-col gap-2">
                {items.map((c) => {
                  const late = isOverdue(c.nextAt, false);
                  return (
                    <li
                      key={c.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", c.id);
                        e.dataTransfer.effectAllowed = "move";
                        setDragging(c.id);
                      }}
                      onDragEnd={() => {
                        setDragging(null);
                        setOver(null);
                      }}
                      className={`group cursor-grab rounded-lg border border-line bg-surface p-3 shadow-[0_1px_2px_rgba(16,24,40,0.05)] active:cursor-grabbing ${dragging === c.id ? "opacity-50" : ""}`}
                    >
                      <Link href={`/clients/${c.id}`} className="block font-semibold leading-snug hover:underline">
                        {c.name}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {wishSummary(c.wish) || t("Авто ще не вказано")}
                        {c.wish.budgetUsd ? ` · ${t("до")} ${fmtInt(c.wish.budgetUsd)} $` : ""}
                      </p>
                      {c.nextStep && <p className={`mt-1.5 line-clamp-2 text-xs ${late ? "font-semibold text-bad" : "text-ink/80"}`}>{c.nextStep}</p>}
                      {c.outcome?.kind === "bought" && <p className="mt-1.5 truncate text-xs font-semibold text-good">{t("Купив")}: {c.outcome.car}</p>}
                      {c.outcome?.kind === "lost" && <p className="mt-1.5 truncate text-xs font-semibold text-bad">{t("Не купив")}: {LOST_REASON_LABEL[c.outcome.reason]}</p>}
                      <p className="mt-1.5">
                        <ContactBadge client={c} compact />
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] text-faint">{c.ownerName ?? ""}</span>
                        <span className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => openQuickContact(c.id)}
                            aria-label={t("Відмітити контакт з {v0}", { v0: c.name })}
                            title={t("Відмітити контакт")}
                            className="grid size-6 place-items-center rounded-md text-muted hover:bg-panel2 hover:text-ink"
                          >
                            <MessageSquarePlus className="size-4" />
                          </button>
                          <button
                            type="button"
                            disabled={col === 0}
                            onClick={() => onMove(c.id, CLIENT_STATUSES[col - 1])}
                            aria-label={t("Перемістити {v0} у «{v1}»", { v0: c.name, v1: col > 0 ? STATUS_LABEL[CLIENT_STATUSES[col - 1]] : "" })}
                            className="grid size-6 place-items-center rounded-md text-muted hover:bg-panel2 hover:text-ink disabled:opacity-30"
                          >
                            <ChevronLeft className="size-4" />
                          </button>
                          <button
                            type="button"
                            disabled={col === CLIENT_STATUSES.length - 1}
                            onClick={() => onMove(c.id, CLIENT_STATUSES[col + 1])}
                            aria-label={t("Перемістити {v0} у «{v1}»", { v0: c.name, v1: col < CLIENT_STATUSES.length - 1 ? STATUS_LABEL[CLIENT_STATUSES[col + 1]] : "" })}
                            className="grid size-6 place-items-center rounded-md text-muted hover:bg-panel2 hover:text-ink disabled:opacity-30"
                          >
                            <ChevronRight className="size-4" />
                          </button>
                        </span>
                      </div>
                    </li>
                  );
                })}
                {items.length === 0 && <li className="rounded-lg border border-dashed border-line2 px-3 py-6 text-center text-xs text-faint">{t("Перетягніть клієнта сюди")}</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
