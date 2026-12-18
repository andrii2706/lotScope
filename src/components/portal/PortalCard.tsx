"use client";

import { Copy, Link2Off, Send, UserRoundCheck } from "lucide-react";
import { useState } from "react";
import { Button, confirmDialog, toast } from "@/components/ui";
import { copyText } from "@/lib/client/clipboard";
import { openMessage } from "@/lib/client/message";
import { disablePortal, enablePortal, portalUrl, setPortalReports } from "@/lib/client/portal";
import { userMessage } from "@/lib/shared/errors";
import { fmtDateTime, fmtInt, t } from "@/lib/shared/i18n";
import { firstName } from "@/lib/shared/portal";
import type { ClientSummary } from "@/types/clients";
import type { PortalState } from "@/types/portal";

export function PortalCard({ client, portal, onChange }: { client: ClientSummary; portal: PortalState; onChange: (p: PortalState | null) => void }) {
  const [busy, setBusy] = useState(false);
  const url = portal.token ? portalUrl(portal.token) : "";

  const run = async (fn: () => Promise<{ portal: PortalState | null }>) => {
    setBusy(true);
    try {
      onChange((await fn()).portal);
    } catch (e) {
      toast({ title: t("Не вдалося зберегти."), body: userMessage(e), tone: "bad" });
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (url && (await copyText(url))) toast({ title: t("Посилання скопійовано"), tone: "good" }, 2500);
  };

  const send = () =>
    openMessage(
      client,
      t("{v0}, ось ваш кабінет: {v1} Тут видно, на якому етапі ваше авто, і варіанти, які ми підібрали.", { v0: firstName(client.name) || client.name, v1: url }),
    );

  const revoke = async () => {
    const ok = await confirmDialog({
      title: t("Вимкнути кабінет клієнта?"),
      message: t("Старе посилання перестане відкриватися, сповіщення в Telegram клієнту припиняться. Новий кабінет можна увімкнути будь-коли."),
      confirmLabel: t("Вимкнути"),
      tone: "danger",
    });
    if (ok) await run(() => disablePortal(client.id));
  };

  return (
    <section className="card p-5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <UserRoundCheck className="size-4 text-muted" /> {t("Кабінет клієнта")}
        </h2>
        <span className={`badge badge-soft font-semibold ${portal.enabled ? "badge-success" : ""}`}>{portal.enabled ? t("увімкнено") : t("вимкнено")}</span>
      </div>
      <p className="text-sm text-muted">{t("Одне посилання для клієнта: етап угоди, шлях авто, запропоновані лоти. Без ваших витрат і максимальної ставки.")}</p>

      {portal.enabled ? (
        <div className="mt-4 space-y-3">
          <div className="flex gap-2">
            <input readOnly value={url} aria-label={t("Посилання на кабінет")} onFocus={(e) => e.currentTarget.select()} className="input w-full font-mono text-[13px]" />
            <Button onClick={() => void copy()} className="shrink-0">
              <Copy className="size-4" /> {t("Копіювати")}
            </Button>
          </div>
          <p className="text-[13px] text-muted">
            {portal.views > 0
              ? t("Клієнт відкривав {v0} раз(и) · востаннє {v1}", { v0: fmtInt(portal.views), v1: portal.viewedAt ? fmtDateTime(portal.viewedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—" })
              : t("Клієнт ще не відкривав кабінет.")}
            {portal.telegramLinked && ` · ${t("сповіщення в Telegram підключено")}`}
          </p>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>{t("Показувати звіти в кабінеті")}</span>
            <input type="checkbox" className="toggle toggle-primary toggle-sm" checked={portal.showReports} disabled={busy} onChange={(e) => void run(() => setPortalReports(client.id, e.target.checked))} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={send}>
              <Send className="size-4" /> {t("Надіслати клієнту")}
            </Button>
            <Button variant="danger" disabled={busy} onClick={() => void revoke()}>
              <Link2Off className="size-4" /> {t("Вимкнути посилання")}
            </Button>
          </div>
        </div>
      ) : (
        <Button className="mt-4" disabled={busy} onClick={() => void run(() => enablePortal(client.id))}>
          {busy ? <span className="loading loading-ring loading-sm" /> : <UserRoundCheck className="size-4" />} {t("Увімкнути кабінет")}
        </Button>
      )}
    </section>
  );
}
