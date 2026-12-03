"use client";

import { CalendarClock, PhoneMissed, FileText, Image as ImageIcon, Mail, MessageCircle, Phone, RefreshCw, Send, StickyNote, Users } from "lucide-react";
import { KIND_LABEL, STATUS_LABEL, isClientStatus, isOverdue } from "@/lib/shared/clients";
import { fmtDateTime, t } from "@/lib/shared/i18n";
import type { ClientEvent, ClientEventKind } from "@/types/clients";

const ICON: Record<ClientEventKind, typeof Phone> = {
  call: Phone,
  missed: PhoneMissed,
  telegram: Send,
  viber: MessageCircle,
  whatsapp: MessageCircle,
  email: Mail,
  meeting: Users,
  note: StickyNote,
  status: RefreshCw,
};

const when = (v: string) => fmtDateTime(v, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function Timeline({ events, onToggle }: { events: ClientEvent[]; onToggle: (event: ClientEvent, done: boolean) => void }) {
  if (!events.length) return <p className="py-6 text-center text-sm text-muted">{t("Ще немає жодного запису. Додайте перший дзвінок чи повідомлення.")}</p>;
  return (
    <ol className="relative space-y-4 border-l border-line pl-6">
      {events.map((e) => {
        const Icon = ICON[e.kind];
        const overdue = isOverdue(e.nextAt, e.nextDone);
        return (
          <li key={e.id} className="relative">
            <span className="absolute -left-[37px] top-0 grid size-7 place-items-center rounded-full border border-line bg-surface text-muted">
              <Icon className="size-3.5" />
            </span>
            <p className="text-xs text-muted">
              <span className="font-semibold text-ink">{KIND_LABEL[e.kind]}</span> · {when(e.happenedAt)} · {e.author || "—"}
            </p>
            {e.kind === "status" ? (
              <p className="mt-1 text-sm">
                {t("Новий статус")}: <span className="font-semibold">{isClientStatus(e.body) ? STATUS_LABEL[e.body] : e.body}</span>
              </p>
            ) : (
              e.body && <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{e.body}</p>
            )}
            {e.files.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-2">
                {e.files.map((f) => (
                  <li key={f.id}>
                    <a href={f.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-panel2 px-3 py-1 text-xs font-semibold hover:bg-line">
                      {f.mediaType === "application/pdf" ? <FileText className="size-3.5" /> : <ImageIcon className="size-3.5" />}
                      {f.name}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {e.nextStep && (
              <label className={`mt-2 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${overdue ? "border-bad/30 bg-bad-bg" : "border-line bg-paper"}`}>
                <input type="checkbox" className="mt-0.5 size-4 accent-[var(--accent)]" checked={e.nextDone} onChange={(ev) => onToggle(e, ev.target.checked)} />
                <span className="min-w-0">
                  <span className={`font-semibold ${e.nextDone ? "text-muted line-through" : ""}`}>{e.nextStep}</span>
                  {e.nextAt && (
                    <span className={`ml-2 inline-flex items-center gap-1 text-xs ${overdue ? "font-bold text-bad" : "text-muted"}`}>
                      <CalendarClock className="size-3.5" />
                      {overdue ? t("прострочено") : t("до")} {when(e.nextAt)}
                    </span>
                  )}
                </span>
              </label>
            )}
          </li>
        );
      })}
    </ol>
  );
}
