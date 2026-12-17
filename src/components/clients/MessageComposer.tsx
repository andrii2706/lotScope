"use client";

import { Copy, ExternalLink, MessageSquareText, Settings2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Select, toast } from "@/components/ui";
import { addClientEvent } from "@/lib/client/clients";
import { copyText } from "@/lib/client/clipboard";
import { closeMessage, messagePreset, openMessage, useMessageTarget } from "@/lib/client/message";
import { useCan, useMe } from "@/lib/client/me";
import { useReports, useSettings } from "@/lib/client/store";
import { CHANNEL_LABEL, kindOfChannel } from "@/lib/shared/clients";
import { fmtInt, t } from "@/lib/shared/i18n";
import { messageChannels, messageLink } from "@/lib/shared/messages";
import { fillTemplate, templatesOf } from "@/lib/shared/templates";
import type { ClientSummary, ContactChannel } from "@/types/clients";
import { CHANNEL_ICON } from "./kindIcons";

export function MessageHost() {
  const client = useMessageTarget();
  if (!client) return null;
  return <MessageComposer key={client.id} client={client} />;
}

function MessageComposer({ client }: { client: ClientSummary }) {
  const me = useMe();
  const settings = useSettings();
  const reports = useReports();
  const canSettings = useCan("settings");
  const channels = useMemo(() => messageChannels(client), [client]);
  const [channel, setChannel] = useState<ContactChannel>(() => (client.channel && channels.includes(client.channel) ? client.channel : (channels[0] ?? "telegram")));
  const templates = useMemo(() => templatesOf(settings.messageTemplates), [settings.messageTemplates]);
  const [tpl, setTpl] = useState("");
  const [text, setText] = useState(() => messagePreset());
  const [log, setLog] = useState(true);
  const area = useRef<HTMLTextAreaElement>(null);

  const shared = reports.find((r) => r.clientId === client.id && r.share);
  const reportUrl = shared?.share ? `${window.location.origin}/r/${shared.share.token}` : "";
  const manager = me.status === "ready" ? (me.user?.name ?? "") : "";
  const company = settings.companyName || (me.status === "ready" ? (me.user?.companyName ?? "") : "");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeMessage();
    document.addEventListener("keydown", onKey);
    area.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const pick = (id: string) => {
    setTpl(id);
    const found = templates.find((x) => x.id === id);
    if (!found) return;
    setText(
      fillTemplate(found.body, {
        name: client.name.split(/\s+/)[0] ?? client.name,
        car: client.wish.cars || t("авто"),
        budget: client.wish.budgetUsd ? `${fmtInt(client.wish.budgetUsd)} $` : t("вашого бюджету"),
        manager,
        company,
        report: reportUrl,
      }),
    );
  };

  const record = async () => {
    if (!log || !text.trim()) return;
    try {
      await addClientEvent(client.id, { kind: kindOfChannel(channel), body: text.trim(), happenedAt: new Date().toISOString(), nextStep: "", nextAt: "" });
    } catch {}
  };

  const send = async () => {
    if (!text.trim()) return area.current?.focus();
    const link = messageLink(channel, client, text, company);
    if (!link) return;
    if (link.copy && (await copyText(text))) toast({ title: t("Текст скопійовано"), body: t("Вставте його в чат {v0}.", { v0: CHANNEL_LABEL[channel] }), tone: "good" }, 4500);
    window.open(link.href, link.href.startsWith("http") ? "_blank" : "_self", "noopener");
    await record();
    closeMessage(true);
  };

  const copyOnly = async () => {
    if (!text.trim()) return;
    if (await copyText(text)) {
      toast({ title: t("Текст скопійовано"), tone: "good" }, 2500);
      await record();
      closeMessage(true);
    }
  };

  const Icon = CHANNEL_ICON[channel];
  const title = t("Повідомлення для {v0}", { v0: client.name });
  return (
    <div className="no-print modal modal-open modal-bottom z-[55] sm:modal-middle" onMouseDown={(e) => e.target === e.currentTarget && closeMessage()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="modal-box w-full max-w-xl border border-base-300 p-0">
        <header className="flex items-center justify-between gap-3 border-b border-base-300 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold">{t("Написати клієнту")}</h2>
            <p className="truncate text-sm text-muted">{client.name}</p>
          </div>
          <button type="button" aria-label={t("Закрити")} onClick={() => closeMessage()} className="btn btn-circle btn-ghost btn-sm">
            <X className="size-4" />
          </button>
        </header>
        <div className="space-y-4 px-5 py-4">
          <div>
            <p className="mb-2 text-[13px] font-medium">{t("Куди надіслати")}</p>
            <div role="radiogroup" aria-label={t("Куди надіслати")} className="flex flex-wrap gap-1.5">
              {channels.map((c) => {
                const ChIcon = CHANNEL_ICON[c];
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={channel === c}
                    onClick={() => setChannel(c)}
                    className={`btn btn-sm gap-1.5 rounded-full ${channel === c ? "btn-primary" : "border-base-300 bg-base-100 font-medium text-muted"}`}
                  >
                    <ChIcon className="size-3.5" /> {CHANNEL_LABEL[c]}
                    {client.channel === c && <span className="badge badge-xs badge-secondary">{t("зручно")}</span>}
                  </button>
                );
              })}
            </div>
            {!client.phone && !client.email && <p className="mt-2 text-xs text-muted">{t("У клієнта немає телефону чи email: текст можна лише скопіювати.")}</p>}
          </div>
          <div className="flex items-end gap-2">
            <label className="block min-w-0 flex-1">
              <span className="mb-1.5 block text-[13px] font-medium">{t("Шаблон")}</span>
              <Select value={tpl} onChange={pick} placeholder={t("Оберіть шаблон або пишіть самі")} label={t("Шаблон")} options={templates.map((x) => ({ value: x.id, label: x.title }))} />
            </label>
            {canSettings && (
              <Link href="/settings#templates" onClick={() => closeMessage()} className="btn btn-ghost btn-square" aria-label={t("Змінити шаблони")} title={t("Змінити шаблони")}>
                <Settings2 className="size-4" />
              </Link>
            )}
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium">{t("Текст")}</span>
            <textarea ref={area} className="textarea min-h-36 w-full text-[15px]" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Добрий день! Підібрав для вас варіанти…")} />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="checkbox checkbox-sm checkbox-primary" checked={log} onChange={(e) => setLog(e.target.checked)} />
            {t("Записати повідомлення в історію клієнта")}
          </label>
          {messageLink(channel, client, "x")?.copy && <p className="text-xs text-muted">{t("{v0} не дає підставити текст у чат, тож ми скопіюємо його: вставте в чаті й надішліть.", { v0: CHANNEL_LABEL[channel] })}</p>}
        </div>
        <footer className="flex flex-wrap gap-2 border-t border-base-300 bg-base-200/50 px-5 py-3.5">
          <Button onClick={() => void send()} disabled={!text.trim()}>
            <Icon className="size-4" /> {t("Відкрити {v0}", { v0: CHANNEL_LABEL[channel] })} <ExternalLink className="size-3.5 opacity-70" />
          </Button>
          <Button variant="secondary" onClick={() => void copyOnly()} disabled={!text.trim()}>
            <Copy className="size-4" /> {t("Копіювати")}
          </Button>
        </footer>
      </div>
    </div>
  );
}

export function MessageCard({ client }: { client: ClientSummary }) {
  const channels = messageChannels(client);
  return (
    <section className="card p-5">
      <h2 className="font-semibold">{t("Повідомлення клієнту")}</h2>
      <p className="mb-3 mt-0.5 text-xs text-muted">{t("Шаблон або свій текст, відкриється потрібний месенджер, а повідомлення запишеться в історію.")}</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => openMessage(client)}>
          <MessageSquareText className="size-4" /> {t("Написати повідомлення")}
        </Button>
        {channels.slice(0, 3).map((c) => {
          const Icon = CHANNEL_ICON[c];
          return (
            <Button key={c} variant="secondary" onClick={() => openMessage({ ...client, channel: c })} aria-label={t("Написати в {v0}", { v0: CHANNEL_LABEL[c] })}>
              <Icon className="size-4" /> {CHANNEL_LABEL[c]}
            </Button>
          );
        })}
      </div>
    </section>
  );
}
