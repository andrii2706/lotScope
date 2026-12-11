"use client";

import { Check, MessageCircle, PhoneCall, PhoneMissed, Send, Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "@/components/ui";
import { addClientEvent } from "@/lib/client/clients";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import type { ClientEventKind, ClientSummary } from "@/types/clients";

interface Mark {
  id: string;
  icon: ReactNode;
  label: string;
  kind: Exclude<ClientEventKind, "status">;
  body: string;
}

export function QuickMarks({ client, onSaved, compact }: { client: ClientSummary; onSaved: () => void; compact?: boolean }) {
  const [busy, setBusy] = useState("");
  const [done, setDone] = useState("");
  const chat: Mark["kind"] = /^@?[A-Za-z]/.test(client.messenger.trim()) ? "telegram" : "viber";
  const marks: Mark[] = [
    { id: "talked", icon: <PhoneCall className="size-4" />, label: t("Поговорили телефоном"), kind: "call", body: t("Поговорили телефоном.") },
    { id: "missed", icon: <PhoneMissed className="size-4" />, label: t("Не взяв трубку"), kind: "missed", body: t("Дзвонив, клієнт не взяв трубку.") },
    { id: "wrote", icon: <MessageCircle className="size-4" />, label: t("Написав повідомлення"), kind: chat, body: t("Написав клієнту повідомлення.") },
    { id: "options", icon: <Send className="size-4" />, label: t("Надіслав варіанти"), kind: chat, body: t("Надіслав клієнту варіанти лотів.") },
    { id: "meeting", icon: <Users className="size-4" />, label: t("Зустрілися"), kind: "meeting", body: t("Зустрілися з клієнтом.") },
  ];

  const mark = async (m: Mark) => {
    setBusy(m.id);
    try {
      await addClientEvent(client.id, { kind: m.kind, body: m.body, happenedAt: new Date().toISOString(), nextStep: "", nextAt: "" });
      setDone(m.id);
      toast({ title: t("Відмічено: {v0}", { v0: m.label }), body: client.name, tone: "good" }, 3000);
      onSaved();
      window.setTimeout(() => setDone((d) => (d === m.id ? "" : d)), 2500);
    } catch (e) {
      toast({ title: t("Не вдалося відмітити"), body: userMessage(e), tone: "bad" });
    } finally {
      setBusy("");
    }
  };

  return (
    <section className={compact ? "" : "card p-5"}>
      <h2 className={compact ? "mb-2 text-sm font-semibold" : "font-semibold"}>{t("Швидка відмітка про контакт")}</h2>
      {!compact && <p className="mb-3 text-xs text-muted">{t("Один клік записує контакт в історію з поточним часом. Деталі й наступний крок — у формі «Новий запис» нижче.")}</p>}
      <div className="flex flex-wrap gap-2">
        {marks.map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={Boolean(busy)}
            onClick={() => void mark(m)}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition disabled:opacity-60 ${done === m.id ? "border-good/40 bg-good-bg text-good" : "border-line2 hover:bg-panel2"}`}
          >
            {busy === m.id ? <span aria-hidden className="loading loading-ring loading-sm" /> : done === m.id ? <Check className="size-4" /> : m.icon}
            {m.label}
          </button>
        ))}
      </div>
    </section>
  );
}
