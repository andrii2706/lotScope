"use client";

import { ArrowRight, Check, FileText, Mail, MessageSquareText, MessageCircle, MessageSquarePlus, Phone, Search, Send } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "@/components/ui";
import { ContactBadge } from "@/components/clients/ContactBadge";
import { QuickMarks } from "@/components/clients/QuickMarks";
import { StatusPill } from "@/components/clients/StatusPill";
import { getClient, setNextDone } from "@/lib/client/clients";
import { openQuickContact, useQuickContactSaved } from "@/lib/client/quickContact";
import { openMessage, useMessagesSent } from "@/lib/client/message";
import { sourceLabel } from "@/lib/shared/sources";
import { ChannelStats } from "@/components/clients/ChannelStats";
import { usd } from "@/lib/shared/calc";
import { CHANNEL_LABEL, CLIENT_STATUSES, KIND_LABEL, STATUS_LABEL, contactLinks, isOverdue, searchHrefFromWish, wishSummary } from "@/lib/shared/clients";
import { userMessage } from "@/lib/shared/errors";
import { fmtDateTime, fmtInt, t } from "@/lib/shared/i18n";
import { stamp } from "@/lib/shared/labels";
import { LOST_REASON_LABEL } from "@/lib/shared/outcome";
import type { ClientDetail, ClientStatus } from "@/types/clients";

const LINK_ICON = { phone: Phone, telegram: Send, viber: MessageCircle, whatsapp: MessageCircle, email: Mail };
const STEPS: ClientStatus[] = CLIENT_STATUSES.filter((s) => s !== "lost");

export function ClientPreview({ clientId, version, onMove, onChanged }: { clientId: string; version: string; onMove: (id: string, next: ClientStatus) => void; onChanged: () => void }) {
  const saved = useQuickContactSaved();
  const sent = useMessagesSent();
  const [data, setData] = useState<ClientDetail | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    getClient(clientId)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError("");
      })
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, [clientId, version, saved, sent, tick]);

  const reload = () => {
    setTick((n) => n + 1);
    onChanged();
  };

  if (error) return <div role="alert" className="alert alert-error alert-soft text-sm">{error}</div>;
  if (!data || data.client.id !== clientId) return <div className="skeleton h-[32rem] rounded-box" aria-busy="true" aria-label={t("Завантажую клієнта…")} />;

  const c = data.client;
  const links = contactLinks(c);
  const step = data.events.filter((e) => e.nextAt && !e.nextDone).sort((a, b) => Date.parse(a.nextAt ?? "") - Date.parse(b.nextAt ?? ""))[0];
  const late = step ? isOverdue(step.nextAt, false) : false;
  const at = STEPS.indexOf(c.status);
  const recent = data.events.filter((e) => e.kind !== "status").slice(0, 3);

  const finish = async () => {
    if (!step) return;
    setBusy(true);
    try {
      await setNextDone(c.id, step.id, true);
      toast({ title: t("Крок виконано"), body: c.name, tone: "good" }, 2500);
      reload();
    } catch (e) {
      toast({ title: t("Не вдалося позначити крок"), body: userMessage(e), tone: "bad" });
    }
    setBusy(false);
  };

  return (
    <section aria-label={t("Картка клієнта {v0}", { v0: c.name })} className="card flex flex-col overflow-hidden">
      <header className="border-b border-base-300 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-extrabold">{c.name}</h2>
            <p className="mt-0.5 truncate text-sm text-muted">
              {[wishSummary(c.wish), c.wish.budgetUsd ? `${t("до")} ${fmtInt(c.wish.budgetUsd)} $` : ""].filter(Boolean).join(" · ") || t("Авто ще не вказано")}
            </p>
          </div>
          <Link href={`/clients/${c.id}`} className="btn btn-ghost btn-sm shrink-0 gap-1 text-accent-text">
            {t("Картка")} <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <StatusPill status={c.status} />
          <ContactBadge client={c} />
          {c.source && <span className="badge badge-soft badge-info badge-sm font-medium">{sourceLabel(c.source)}</span>}
          {c.channel && <span className="badge badge-ghost badge-sm font-medium">{t("зручно: {v0}", { v0: CHANNEL_LABEL[c.channel] })}</span>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {links.slice(0, 2).map((l, i) => {
            const Icon = LINK_ICON[l.kind];
            return (
              <a
                key={l.kind}
                href={l.href}
                target={l.kind === "phone" || l.kind === "email" ? undefined : "_blank"}
                rel="noreferrer"
                className={`btn btn-sm gap-1.5 ${i === 0 ? "btn-primary" : "border-base-300 bg-base-100 hover:bg-base-200"}`}
              >
                <Icon className="size-4" /> {l.label}
              </a>
            );
          })}
          <button type="button" onClick={() => openMessage(c)} className="btn btn-sm gap-1.5 border-base-300 bg-base-100 hover:bg-base-200">
            <MessageSquareText className="size-4" /> {t("Написати")}
          </button>
          <button type="button" onClick={() => openQuickContact(c.id)} className="btn btn-sm gap-1.5 border-base-300 bg-base-100 hover:bg-base-200">
            <MessageSquarePlus className="size-4" /> {t("Відмітити")}
          </button>
        </div>
      </header>

      <div className="border-b border-base-300 px-5 py-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-faint">{t("Етап")}</p>
        {c.status === "lost" ? (
          <p className="text-sm font-semibold text-bad">
            {t("Відмовився")}
            {c.outcome?.kind === "lost" ? ` · ${LOST_REASON_LABEL[c.outcome.reason]}` : ""}
          </p>
        ) : (
          <ul className="steps steps-horizontal steps-compact -mx-2 w-[calc(100%+1rem)] text-[11px]">
            {STEPS.map((s, i) => (
              <li key={s} data-content={i < at ? "✓" : String(i + 1)} className={`step ${i <= at ? "step-primary" : ""}`}>
                <button
                  type="button"
                  onClick={() => s !== c.status && onMove(c.id, s)}
                  aria-current={s === c.status ? "step" : undefined}
                  title={STATUS_LABEL[s]}
                  aria-label={t("Етап: {v0}", { v0: STATUS_LABEL[s] })}
                  className={`max-w-full truncate px-0.5 leading-tight hover:text-primary ${s === c.status ? "font-semibold text-base-content" : "text-faint"}`}
                >
                  {STATUS_LABEL[s]}
                </button>
              </li>
            ))}
          </ul>
        )}
        {c.outcome?.kind === "bought" && (
          <p className="mt-2 text-sm font-semibold text-good">
            {t("Купив")}: {c.outcome.car}
            {c.outcome.priceUsd ? ` · ${usd(c.outcome.priceUsd)}` : ""}
          </p>
        )}
      </div>

      {step && (
        <div role="status" className={`alert alert-soft mx-5 mt-4 block p-3.5 ${late ? "alert-error" : ""}`}>
          <p className={`text-xs font-semibold uppercase tracking-wider ${late ? "text-bad" : "text-faint"}`}>
            {late ? t("Крок прострочено") : t("Наступний крок")} · {fmtDateTime(step.nextAt ?? "", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
          </p>
          <p className="mt-1 text-[15px] font-semibold">{step.nextStep}</p>
          <button type="button" onClick={() => void finish()} disabled={busy} className="btn btn-sm mt-2.5 gap-1.5 border-base-300 bg-base-100">
            {busy ? <span className="loading loading-spinner loading-xs" /> : <Check className="size-4" />} {t("Виконано")}
          </button>
        </div>
      )}

      <div className="px-5 pt-4">
        <QuickMarks client={c} onSaved={reload} compact />
      </div>

      <div className="px-5 pt-5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold">{t("Авто для клієнта · {v0}", { v0: data.reports.length })}</h3>
          <Link href={searchHrefFromWish(c.wish, c.id)} className="btn btn-ghost btn-xs gap-1 text-accent-text">
            <Search className="size-3.5" /> {t("Підібрати")}
          </Link>
        </div>
        {data.reports.length === 0 ? (
          <p className="text-sm text-muted">{t("Звітів ще немає.")}</p>
        ) : (
          <ul className="menu w-full rounded-box border border-base-300 p-1">
            {data.reports.slice(0, 4).map((r) => (
              <li key={r.id}>
                <Link href={`/report/${r.id}`} className="gap-2.5 py-2">
                  <FileText className="size-4 shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 truncate font-medium">{r.title}</span>
                  {c.outcome?.kind === "bought" && c.outcome.reportId === r.id && <span className="badge badge-soft badge-success badge-sm">{t("куплено")}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="px-5 pb-5 pt-5">
        <h3 className="mb-2 text-sm font-semibold">{t("Як контактували")}</h3>
        <div className="mb-4">
          <ChannelStats events={data.events} />
        </div>
        <h3 className="mb-2 text-sm font-semibold">{t("Остання взаємодія")}</h3>
        {recent.length === 0 ? (
          <p className="text-sm text-muted">{t("Записів ще немає.")}</p>
        ) : (
          <ul className="timeline timeline-vertical timeline-compact">
            {recent.map((e, i) => (
              <li key={e.id} className="text-sm">
                {i > 0 && <hr className="bg-base-300" />}
                <span className="timeline-middle">
                  <span aria-hidden className={`status ${e.kind === "missed" ? "status-warning" : e.kind === "note" ? "status-neutral" : "status-success"}`} />
                </span>
                <span className="timeline-end timeline-box mb-2 min-w-0 border-base-300 bg-base-100 py-2 shadow-none">
                  <span className="font-semibold">{KIND_LABEL[e.kind]}</span> <span className="text-xs text-muted">· {stamp(e.happenedAt)}</span>
                  {e.body && <span className="line-clamp-2 block text-muted">{e.body}</span>}
                </span>
                {i < recent.length - 1 && <hr className="bg-base-300" />}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
