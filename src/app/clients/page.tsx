"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Columns3, List, LoaderCircle, MessageSquarePlus, Plus, Search, X } from "lucide-react";
import { ContactBadge } from "@/components/clients/ContactBadge";
import { ClientBoard } from "@/components/clients/ClientBoard";
import { ClientPreview } from "@/components/clients/ClientPreview";
import { useNewClientRequests } from "@/lib/client/newClient";
import { QuickContactButton } from "@/components/clients/QuickContact";
import { openQuickContact, useQuickContactSaved } from "@/lib/client/quickContact";
import { askOutcome, needsOutcome } from "@/lib/client/outcome";
import { LOST_REASON_LABEL } from "@/lib/shared/outcome";
import { usd } from "@/lib/shared/calc";
import { setLocalPref, useLocalPref } from "@/lib/client/localPref";
import { useEffect, useMemo, useState } from "react";
import { Button, Notice, PageHeader, Select } from "@/components/ui";
import { ClientFields } from "@/components/clients/ClientFields";
import { StatusPill } from "@/components/clients/StatusPill";
import { createClient, listClients, updateClient } from "@/lib/client/clients";
import { toast } from "@/components/ui";
import { endOfToday } from "@/lib/client/dates";
import { useMe } from "@/lib/client/me";
import { CLIENT_STATUSES, EMPTY_WISH, STALE_DAYS, STATUS_LABEL, contactFreshness, isOverdue, wishSummary } from "@/lib/shared/clients";
import { userMessage } from "@/lib/shared/errors";
import { fmtDateTime, fmtInt, t } from "@/lib/shared/i18n";
import { stamp } from "@/lib/shared/labels";
import type { ClientInput, ClientsResponse, ClientStatus } from "@/types/clients";

const blank = (ownerId: string): ClientInput => ({ name: "", phone: "", email: "", messenger: "", source: "", note: "", wish: { ...EMPTY_WISH }, ownerId });

export default function ClientsPage() {
  const router = useRouter();
  const me = useMe();
  const myId = me.status === "ready" ? (me.user?.id ?? "") : "";
  const [data, setData] = useState<ClientsResponse | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<ClientStatus | "" | "open">("open");
  const [owner, setOwner] = useState("");
  const [contact, setContact] = useState<"" | "stale" | "today">("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const newRequests = useNewClientRequests();
  const [seenRequests, setSeenRequests] = useState(newRequests);
  const [creating, setCreating] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("new") === "1");
  const [draft, setDraft] = useState<ClientInput>(() => blank(myId));
  const [selected, setSelected] = useState("");
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const view = useLocalPref("lotscope.clientsView", "list") === "board" ? "board" : "list";
  const board = view === "board";
  const setView = (v: "list" | "board") => setLocalPref("lotscope.clientsView", v);
  const reload = useQuickContactSaved();
  if (newRequests !== seenRequests) {
    setSeenRequests(newRequests);
    setDraft(blank(myId));
    setCreating(true);
  }

  useEffect(() => {
    const id = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    let alive = true;
    listClients({ owner, q: query, status: board || status === "open" ? "" : status })
      .then((d) => alive && setData(d))
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, [owner, query, status, board, reload, version]);

  const clients = useMemo(
    () =>
      (data?.clients ?? [])
        .filter((c) => board || status !== "open" || !["bought", "delivered", "lost"].includes(c.status))
        .filter((c) => {
          if (!contact) return true;
          const f = contactFreshness(c);
          return contact === "today" ? f?.level === "today" : f?.level === "stale" || f?.level === "never";
        }),
    [data, status, board, contact],
  );
  const active = clients.find((c) => c.id === selected)?.id ?? clients[0]?.id ?? "";
  const pick = (e: React.MouseEvent, id: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || !window.matchMedia("(min-width: 1280px)").matches) return;
    e.preventDefault();
    setSelected(id);
  };
  const contactStats = useMemo(() => {
    const open = (data?.clients ?? []).map((c) => contactFreshness(c)).filter((f) => f !== null);
    return { today: open.filter((f) => f.level === "today").length, stale: open.filter((f) => f.level === "stale" || f.level === "never").length };
  }, [data]);

  const move = async (id: string, next: ClientStatus) => {
    const prev = data?.clients.find((c) => c.id === id);
    if (!data || !prev || prev.status === next) return;
    if (needsOutcome(next, prev.outcome)) {
      const saved = await askOutcome(prev, next);
      if (saved) {
        setData((d) => (d ? { ...d, clients: d.clients.map((c) => (c.id === id ? saved : c)) } : d));
        setVersion((v) => v + 1);
      }
      return;
    }
    setData({ ...data, clients: data.clients.map((c) => (c.id === id ? { ...c, status: next } : c)) });
    try {
      await updateClient(id, { status: next });
      setVersion((v) => v + 1);
      toast({ title: t("{v0}: {v1}", { v0: prev.name, v1: STATUS_LABEL[next] }), tone: "good" }, 3000);
    } catch (e) {
      setData((d) => (d ? { ...d, clients: d.clients.map((c) => (c.id === id ? { ...c, status: prev.status } : c)) } : d));
      toast({ title: t("Статус не змінено"), body: userMessage(e), tone: "bad" });
    }
  };
  const due = useMemo(() => {
    const end = endOfToday();
    return (data?.clients ?? []).filter((c) => c.nextAt && c.status !== "lost" && Date.parse(c.nextAt) <= end).sort((a, b) => Date.parse(a.nextAt ?? "") - Date.parse(b.nextAt ?? ""));
  }, [data]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.name.trim()) return setProblem(t("Вкажіть ім'я клієнта."));
    setSaving(true);
    setProblem("");
    try {
      const { client } = await createClient({ ...draft, ownerId: draft.ownerId || myId });
      router.push(`/clients/${client.id}`);
    } catch (err) {
      setProblem(userMessage(err, t("Не вдалося зберегти клієнта.")));
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={t("Клієнти")}
        description={t("Хто який автомобіль хоче, що з ним обговорили і який наступний крок. Звіти LotScope можна прив'язати до клієнта.")}
        action={
          !creating && (
            <div className="flex flex-wrap gap-2">
              <QuickContactButton />
              <Button
                onClick={() => {
                  setDraft(blank(myId));
                  setCreating(true);
                }}
              >
                <Plus className="size-4" /> {t("Новий клієнт")}
              </Button>
            </div>
          )
        }
      />
      {error && (
        <div className="mb-5">
          <Notice tone="bad" title={t("Помилка")}>
            {error}
          </Notice>
        </div>
      )}

      {creating && (
        <form onSubmit={save} noValidate className="card mb-6 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{t("Новий клієнт")}</h2>
            <button type="button" aria-label={t("Закрити")} onClick={() => setCreating(false)} className="rounded-lg p-2 text-muted hover:bg-panel2 hover:text-ink">
              <X className="size-4" />
            </button>
          </div>
          <ClientFields value={draft} onChange={setDraft} owners={data?.owners ?? []} canAssign={data?.canAssign ?? false} invalidName={Boolean(problem) && !draft.name.trim()} />
          {problem && (
            <p role="alert" className="mt-3 text-sm font-bold text-bad">
              {problem}
            </p>
          )}
          <div className="mt-5 flex gap-3">
            <Button type="submit" disabled={saving}>
              {saving && <LoaderCircle className="size-4 animate-spin" />} {t("Зберегти клієнта")}
            </Button>
            <Button variant="secondary" onClick={() => setCreating(false)}>
              {t("Скасувати")}
            </Button>
          </div>
        </form>
      )}

      {contactStats.stale > 0 && contact !== "stale" && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-bad/25 bg-bad-bg px-4 py-3 text-sm">
          <span className="size-2 rounded-full bg-bad" aria-hidden />
          <span className="flex-1 font-semibold text-bad">{t("Клієнтів без контакту {v0}+ днів: {v1}", { v0: STALE_DAYS, v1: contactStats.stale })}</span>
          <button type="button" onClick={() => setContact("stale")} className="font-semibold text-bad underline-offset-2 hover:underline">
            {t("Показати")}
          </button>
        </div>
      )}

      {due.length > 0 && (
        <section className="card mb-6 p-5">
          <h2 className="mb-3 flex items-center gap-2 font-semibold">
            <CalendarClock className="size-4 text-accent-text" /> {t("Сьогодні й прострочене")}
          </h2>
          <ul className="divide-y divide-line">
            {due.map((c) => {
              const late = isOverdue(c.nextAt, false);
              return (
                <li key={c.id}>
                  <Link href={`/clients/${c.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 hover:text-accent-text">
                    <span className="font-semibold">{c.name}</span>
                    <span className="min-w-0 flex-1 text-sm text-muted">{c.nextStep}</span>
                    <span className={`text-xs ${late ? "font-bold text-bad" : "text-muted"}`}>
                      {late ? t("прострочено") : t("сьогодні")} · {fmtDateTime(c.nextAt ?? "", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mb-4 flex flex-wrap items-end gap-3">
        <label className="relative min-w-60 flex-1">
          <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Пошук")}</span>
          <Search className="pointer-events-none absolute bottom-3 left-3.5 z-10 size-4 text-faint" />
          <input className="input w-full !pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Ім'я, телефон, авто")} />
        </label>
        <div role="radiogroup" aria-label={t("Вигляд списку")} className="flex min-h-11 gap-1 rounded-[10px] bg-panel2 p-1">
          {([["list", List, t("Список")], ["board", Columns3, t("Дошка")]] as const).map(([v, Icon, label]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              onClick={() => setView(v)}
              className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 text-[13px] font-medium ${view === v ? "bg-surface font-semibold text-ink shadow-[0_1px_2px_rgba(16,24,40,0.08)] ring-1 ring-line" : "text-muted hover:text-ink"}`}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
        {!board && <label className="w-full sm:w-56">
          <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Статус")}</span>
          <Select<ClientStatus | "" | "open">
            value={status}
            onChange={setStatus}
            options={[{ value: "open", label: t("У роботі") }, { value: "", label: t("Усі") }, ...CLIENT_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))]}
          />
        </label>}
        <label className="w-full sm:w-56">
          <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Контакт")}</span>
          <Select<"" | "stale" | "today">
            value={contact}
            onChange={setContact}
            options={[
              { value: "", label: t("Будь-який") },
              { value: "stale", label: t("Без контакту {v0}+ днів ({v1})", { v0: STALE_DAYS, v1: contactStats.stale }) },
              { value: "today", label: t("Був контакт сьогодні ({v0})", { v0: contactStats.today }) },
            ]}
          />
        </label>
        {data?.canAssign && (data.owners.length ?? 0) > 1 && (
          <label className="w-full sm:w-56">
            <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Менеджер")}</span>
            <Select value={owner} onChange={setOwner} options={[{ value: "", label: t("Усі менеджери") }, ...data.owners.map((o) => ({ value: o.id, label: o.name }))]} />
          </label>
        )}
      </section>

      {!data ? (
        <p className="text-sm text-muted">{t("Завантажую…")}</p>
      ) : board ? (
        <ClientBoard clients={clients} onMove={(id, next) => void move(id, next)} />
      ) : clients.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="font-semibold">{query || status !== "open" ? t("Нікого не знайдено") : t("Клієнтів ще немає")}</p>
          <p className="mt-1 text-sm text-muted">{t("Додайте клієнта й запишіть, яке авто він хоче. Потім одним кліком шукайте лоти під його запит.")}</p>
          {!query && status === "open" && (
            <Button
              className="mt-4"
              onClick={() => {
                setDraft(blank(myId));
                setCreating(true);
              }}
            >
              <Plus className="size-4" /> {t("Додати першого клієнта")}
            </Button>
          )}
        </div>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="card overflow-hidden">
          <ul>
            {clients.map((c) => {
              const late = isOverdue(c.nextAt, false);
              const on = c.id === active;
              return (
                <li key={c.id} className={`relative flex items-stretch border-b border-line last:border-b-0 hover:bg-panel2 ${on ? "xl:bg-accent/[0.06]" : ""}`}>
                  {on && <span aria-hidden className="absolute inset-y-0 left-0 hidden w-[3px] bg-accent xl:block" />}
                  <Link
                    href={`/clients/${c.id}`}
                    onClick={(e) => pick(e, c.id)}
                    aria-current={on ? "true" : undefined}
                    className="grid min-w-0 flex-1 gap-x-4 gap-y-1 py-3.5 pl-4 pr-2 sm:grid-cols-[1.3fr_1.4fr_1fr] sm:pl-5 xl:grid-cols-[1.2fr_1fr]"
                  >
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-bold">{c.name}</span>
                        <StatusPill status={c.status} />
                        <ContactBadge client={c} />
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {[c.phone, c.ownerName && data.canAssign ? c.ownerName : ""].filter(Boolean).join(" · ") || "—"}
                      </span>
                    </span>
                    <span className="min-w-0 text-sm">
                      <span className="block truncate">{wishSummary(c.wish) || <span className="text-muted">{t("Авто ще не вказано")}</span>}</span>
                      <span className="text-xs text-muted">
                        {c.wish.budgetUsd ? `${t("до")} ${fmtInt(c.wish.budgetUsd)} $ · ` : ""}
                        {t("звітів")}: {c.reports}
                      </span>
                      {c.nextStep && !c.outcome && <span className={`hidden truncate text-xs xl:block ${late ? "font-semibold text-bad" : "text-muted"}`}>→ {c.nextStep}</span>}
                    </span>
                    <span className="min-w-0 text-sm sm:text-right xl:hidden">
                      {c.outcome?.kind === "bought" ? (
                        <span className="block truncate font-semibold text-good">
                          {t("Купив")}: {c.outcome.car}
                          {c.outcome.priceUsd ? ` · ${usd(c.outcome.priceUsd)}` : ""}
                        </span>
                      ) : c.outcome?.kind === "lost" ? (
                        <span className="block truncate font-semibold text-bad">
                          {t("Не купив")}: {LOST_REASON_LABEL[c.outcome.reason]}
                        </span>
                      ) : c.nextStep ? (
                        <span className={`block truncate ${late ? "font-bold text-bad" : ""}`}>{c.nextStep}</span>
                      ) : (
                        <span className="block text-muted">{t("Без наступного кроку")}</span>
                      )}
                      <span className="text-xs text-muted">
                        {t("Останній контакт")}: {c.lastContactAt ? stamp(c.lastContactAt) : t("ще не було")}
                      </span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => openQuickContact(c.id)}
                    aria-label={t("Відмітити контакт з {v0}", { v0: c.name })}
                    title={t("Відмітити контакт")}
                    className="m-2 grid w-10 shrink-0 place-items-center self-center rounded-lg text-muted hover:bg-surface hover:text-ink sm:m-3"
                  >
                    <MessageSquarePlus className="size-5" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        {active && (
          <div className="sticky top-24 hidden xl:block">
            <ClientPreview
              clientId={active}
              version={`${version}-${reload}`}
              onMove={(id, next) => void move(id, next)}
              onChanged={() => setVersion((v) => v + 1)}
            />
          </div>
        )}
        </div>
      )}
    </div>
  );
}
