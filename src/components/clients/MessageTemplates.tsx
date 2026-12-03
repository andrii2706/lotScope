"use client";

import { Copy, MessageCircle, Send } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, Select, toast } from "@/components/ui";
import { addClientEvent } from "@/lib/client/clients";
import { copyText } from "@/lib/client/clipboard";
import { phoneDigits } from "@/lib/shared/clients";
import { fmtInt, t } from "@/lib/shared/i18n";
import { fillTemplate, templatesOf } from "@/lib/shared/templates";
import type { ClientSummary } from "@/types/clients";
import type { MessageTemplate } from "@/types/report";

export function MessageTemplates({
  client,
  saved,
  manager,
  company,
  reportUrl,
  canEdit,
  onLogged,
}: {
  client: ClientSummary;
  saved: MessageTemplate[];
  manager: string;
  company: string;
  reportUrl: string;
  canEdit: boolean;
  onLogged: () => void;
}) {
  const list = useMemo(() => templatesOf(saved), [saved]);
  const [id, setId] = useState("");
  const [text, setText] = useState("");
  const [log, setLog] = useState(true);
  const digits = phoneDigits(client.phone);
  const handle = /^@?([A-Za-z][A-Za-z0-9_]{3,31})$/.exec(client.messenger.trim())?.[1] ?? "";

  const pick = (next: string) => {
    setId(next);
    const tpl = list.find((x) => x.id === next);
    if (!tpl) return setText("");
    setText(
      fillTemplate(tpl.body, {
        name: client.name.split(/\s+/)[0] ?? client.name,
        car: client.wish.cars || t("авто"),
        budget: client.wish.budgetUsd ? `${fmtInt(client.wish.budgetUsd)} $` : t("вашого бюджету"),
        manager,
        company,
        report: reportUrl,
      }),
    );
  };

  const after = async (kind: "telegram" | "viber" | "whatsapp" | "note") => {
    if (!log || !text.trim()) return;
    try {
      await addClientEvent(client.id, { kind, body: text.trim(), happenedAt: new Date().toISOString(), nextStep: "", nextAt: "" });
      onLogged();
    } catch {}
  };

  const open = (kind: "telegram" | "viber" | "whatsapp") => {
    const enc = encodeURIComponent(text);
    const href =
      kind === "whatsapp"
        ? `https://wa.me/${digits}?text=${enc}`
        : kind === "viber"
          ? `viber://forward?text=${enc}`
          : handle
            ? `https://t.me/${handle}`
            : `https://t.me/share/url?url=${encodeURIComponent(reportUrl || " ")}&text=${enc}`;
    if (kind === "telegram" && handle) void copyText(text).then((ok) => ok && toast({ title: t("Текст скопійовано"), body: t("Вставте його в чат Telegram."), tone: "good" }, 4000));
    window.open(href, "_blank", "noopener");
    void after(kind);
  };

  return (
    <section className="card p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-semibold">{t("Шаблони повідомлень")}</h2>
        {canEdit && (
          <Link href="/settings#templates" className="text-xs font-semibold text-accent-text hover:underline">
            {t("Змінити шаблони")}
          </Link>
        )}
      </div>
      <Select value={id} onChange={pick} placeholder={t("Оберіть шаблон")} label={t("Шаблон")} options={list.map((x) => ({ value: x.id, label: x.title }))} />
      {id && (
        <>
          <textarea className="textarea w-full mt-3 min-h-28 !text-sm" value={text} onChange={(e) => setText(e.target.value)} aria-label={t("Текст повідомлення")} />
          <label className="mt-2 flex items-center gap-2 text-xs text-muted">
            <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={log} onChange={(e) => setLog(e.target.checked)} />
            {t("Записати надіслане в історію клієнта")}
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={async () => {
                if (await copyText(text)) {
                  toast({ title: t("Текст скопійовано"), tone: "good" }, 3000);
                  void after("note");
                }
              }}
            >
              <Copy className="size-4" /> {t("Копіювати")}
            </Button>
            <Button variant="secondary" onClick={() => open("telegram")}>
              <Send className="size-4" /> Telegram
            </Button>
            {digits.length >= 9 && (
              <>
                <Button variant="secondary" onClick={() => open("viber")}>
                  <MessageCircle className="size-4" /> Viber
                </Button>
                <Button variant="secondary" onClick={() => open("whatsapp")}>
                  <MessageCircle className="size-4" /> WhatsApp
                </Button>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
