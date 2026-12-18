"use client";

import { openClientForm } from "@/lib/client/clientForm";
import { useCrumbTitle } from "@/lib/client/crumb";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Camera, ArrowLeft, Check, Columns3, ExternalLink, FileText, Mail, MessageCircle, Pencil, Phone, Plus, Search, Send, Trash2, Unlink } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Notice, PageHeader, Select, confirmDialog, PageLoader } from "@/components/ui";
import { EventComposer } from "@/components/clients/EventComposer";
import { Timeline } from "@/components/clients/Timeline";
import { MessageCard } from "@/components/clients/MessageComposer";
import { ChannelStats } from "@/components/clients/ChannelStats";
import { sourceLabel } from "@/lib/shared/sources";
import { useMessagesSent } from "@/lib/client/message";
import { useCan } from "@/lib/client/me";
import { ClientHistory } from "@/components/audit/ClientHistory";
import { ClientMatches } from "@/components/clients/ClientMatches";
import { QuickMarks } from "@/components/clients/QuickMarks";
import { OutcomeCard } from "@/components/clients/OutcomeCard";
import { askOutcome, needsOutcome } from "@/lib/client/outcome";
import { ContactBadge } from "@/components/clients/ContactBadge";
import { useReports } from "@/lib/client/store";
import { StatusPill } from "@/components/clients/StatusPill";
import { JourneyCard } from "@/components/portal/JourneyCard";
import { OffersCard } from "@/components/portal/OffersCard";
import { PortalCard } from "@/components/portal/PortalCard";
import { getPortal } from "@/lib/client/portal";
import { PORTAL_STATUSES_WITH_JOURNEY } from "@/lib/shared/portal";
import type { PortalState } from "@/types/portal";
import { deleteClient, getClient, linkReport, setNextDone, updateClient } from "@/lib/client/clients";
import { CHANNEL_LABEL, CLIENT_STATUSES, STATUS_LABEL, contactLinks, searchHrefFromWish, wishSummary } from "@/lib/shared/clients";
import { userMessage } from "@/lib/shared/errors";
import { fmtDate, fmtInt, t } from "@/lib/shared/i18n";
import { formatDate, lotTitle } from "@/lib/shared/labels";
import type { ClientDetail, ClientEvent, ClientInput, ClientStatus } from "@/types/clients";

const LINK_ICON = { phone: Phone, telegram: Send, viber: MessageCircle, whatsapp: MessageCircle, email: Mail, instagram: Camera };

export default function ClientPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const reports = useReports();
  const sent = useMessagesSent();
  const canAudit = useCan("audit");
  const [data, setData] = useState<ClientDetail | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attach, setAttach] = useState("");
  const [portal, setPortal] = useState<PortalState | null>(null);
  useCrumbTitle(data?.client.name);

  const load = useCallback(async () => {
    try {
      setData(await getClient(id));
      getPortal(id)
        .then((p) => setPortal(p.portal))
        .catch(() => undefined);
      setError("");
    } catch (e) {
      setError(userMessage(e));
    }
  }, [id]);

  useEffect(() => {
    let alive = true;
    getClient(id)
      .then((d) => alive && setData(d))
      .catch((e: unknown) => alive && setError(userMessage(e)));
    getPortal(id)
      .then((p) => alive && setPortal(p.portal))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [id, sent]);

  const free = useMemo(() => reports.filter((r) => r.saved && !r.clientId && !data?.reports.some((x) => x.id === r.id)).slice(0, 50), [reports, data]);

  if (error && !data) {
    return (
      <div>
        <Link href="/clients" className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink lg:hidden">
          <ArrowLeft className="size-4" /> {t("Усі клієнти")}
        </Link>
        <Notice tone="bad" title={t("Помилка")}>
          {error}
        </Notice>
      </div>
    );
  }
  if (!data) return <PageLoader />;
  const c = data.client;
  const links = contactLinks(c);
  const fuel: Record<string, string> = { petrol: t("Бензин"), diesel: t("Дизель"), hybrid: t("Гібрид"), electric: t("Електро") };
  const gear: Record<string, string> = { auto: t("Автомат"), manual: t("Механіка") };
  const drive: Record<string, string> = { fwd: t("Передній"), rwd: t("Задній"), awd: t("Повний") };
  const facts: [string, string][] = [
    [t("Марка й модель"), c.wish.cars],
    [t("Роки"), c.wish.yearFrom || c.wish.yearTo ? `${c.wish.yearFrom || "…"} – ${c.wish.yearTo || "…"}` : ""],
    [t("Бюджет під ключ"), c.wish.budgetUsd ? `${fmtInt(c.wish.budgetUsd)} $` : ""],
    [t("Пробіг до"), c.wish.maxMileageKm ? `${fmtInt(c.wish.maxMileageKm)} ${t("км")}` : ""],
    [t("Пальне"), fuel[c.wish.fuel] ?? ""],
    [t("Коробка"), gear[c.wish.transmission] ?? ""],
    [t("Привід"), drive[c.wish.drive] ?? ""],
    [t("Пошкодження"), c.wish.damage],
    [t("Бажаний термін"), c.wish.deadline ? fmtDate(`${c.wish.deadline}T12:00:00Z`) : ""],
    [t("Побажання"), c.wish.note],
  ].filter((f): f is [string, string] => Boolean(f[1]));

  async function patch(body: Partial<ClientInput> & { status?: ClientStatus }) {
    setBusy(true);
    try {
      await updateClient(id, body);
      await load();
      return true;
    } catch (e) {
      setError(userMessage(e, t("Не вдалося зберегти.")));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(s: ClientStatus) {
    if (!data) return;
    if (needsOutcome(s, data.client.outcome)) {
      if (await askOutcome(data.client, s)) await load();
      return;
    }
    await patch({ status: s });
  }

  async function toggle(event: ClientEvent, done: boolean) {
    try {
      await setNextDone(id, event.id, done);
      await load();
    } catch (e) {
      setError(userMessage(e));
    }
  }

  async function link(reportId: string, clientId: string | null) {
    try {
      await linkReport(reportId, clientId);
      setAttach("");
      await load();
    } catch (e) {
      setError(userMessage(e));
    }
  }

  return (
    <div>
      <Link href="/clients" className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink lg:hidden">
        <ArrowLeft className="size-4" /> {t("Усі клієнти")}
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {c.name} <StatusPill status={c.status} /> <ContactBadge client={c} />
          </span>
        }
        description={[wishSummary(c.wish), c.ownerName ? `${t("менеджер")}: ${c.ownerName}` : ""].filter(Boolean).join(" · ") || undefined}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href={searchHrefFromWish(c.wish, c.id)} className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-line2 bg-surface px-4 text-sm font-semibold hover:bg-panel2">
              <Search className="size-4" /> {t("Шукати лоти")}
            </Link>
            <Link href={`/?client=${c.id}`} className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-accent px-4 text-sm font-semibold text-accent-ink hover:brightness-110">
              <Plus className="size-4" /> {t("Новий аналіз")}
            </Link>
          </div>
        }
      />
      {error && (
        <div className="mb-5">
          <Notice tone="bad" title={t("Помилка")}>
            {error}
          </Notice>
        </div>
      )}

      <section className="card mb-5 p-4">
        <p className="mb-2 text-[13px] font-medium text-muted">{t("Етап")}</p>
        <ol className="flex flex-wrap gap-1.5">
          {CLIENT_STATUSES.map((s) => {
            const on = s === c.status;
            return (
              <li key={s}>
                <button
                  type="button"
                  disabled={busy || on}
                  aria-current={on ? "step" : undefined}
                  onClick={() => void changeStatus(s)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition ${
                    on ? "border-accent-text bg-accent text-accent-ink" : "border-line2 text-muted hover:text-ink"
                  }`}
                >
                  {on && <Check className="size-3.5" />}
                  {STATUS_LABEL[s]}
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <OutcomeCard data={data} onChanged={() => void load()} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div className="space-y-5">
          <>
              <section className="card p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="font-semibold">{t("Контакти")}</h2>
                  <Button
                    variant="ghost"
                    onClick={() => void openClientForm(c).then((saved) => saved && load())}
                  >
                    <Pencil className="size-4" /> {t("Редагувати")}
                  </Button>
                </div>
                <dl className="space-y-1.5 text-sm">
                  {c.phone && (
                    <div className="flex gap-2">
                      <dt className="w-24 shrink-0 text-muted">{t("Телефон")}</dt>
                      <dd className="font-semibold">{c.phone}</dd>
                    </div>
                  )}
                  {c.messenger && (
                    <div className="flex gap-2">
                      <dt className="w-24 shrink-0 text-muted">Telegram</dt>
                      <dd className="font-semibold">{c.messenger}</dd>
                    </div>
                  )}
                  {c.email && (
                    <div className="flex gap-2">
                      <dt className="w-24 shrink-0 text-muted">Email</dt>
                      <dd className="min-w-0 break-all font-semibold">{c.email}</dd>
                    </div>
                  )}
                  {c.source && (
                    <div className="flex gap-2">
                      <dt className="w-24 shrink-0 text-muted">{t("Звідки прийшов")}</dt>
                      <dd>
                        <span className="badge badge-soft badge-info font-medium">{sourceLabel(c.source)}</span>
                      </dd>
                    </div>
                  )}
                  {c.channel && (
                    <div className="flex gap-2">
                      <dt className="w-24 shrink-0 text-muted">{t("Зручний канал")}</dt>
                      <dd className="font-semibold">{CHANNEL_LABEL[c.channel]}</dd>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <dt className="w-24 shrink-0 text-muted">{t("Як контактували")}</dt>
                    <dd className="min-w-0">
                      <ChannelStats events={data.events} />
                    </dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-24 shrink-0 text-muted">{t("Додано")}</dt>
                    <dd>{formatDate(c.createdAt)}</dd>
                  </div>
                </dl>
                {links.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {links.map((l) => {
                      const Icon = LINK_ICON[l.kind];
                      return (
                        <a
                          key={l.kind}
                          href={l.href}
                          target={l.href.startsWith("http") ? "_blank" : undefined}
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full border border-line2 px-3 py-1.5 text-[13px] font-semibold hover:bg-panel2"
                        >
                          <Icon className="size-3.5" /> {l.label}
                        </a>
                      );
                    })}
                  </div>
                )}
                {c.note && <p className="mt-4 whitespace-pre-line rounded-lg bg-paper px-3 py-2 text-sm">{c.note}</p>}
              </section>

              <section className="card p-5">
                <h2 className="mb-3 font-semibold">{t("Яке авто хоче")}</h2>
                {facts.length ? (
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                    {facts.map(([k, v]) => (
                      <div key={k} className="contents">
                        <dt className="text-muted">{k}</dt>
                        <dd className="font-semibold">{v}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-sm text-muted">{t("Запит ще не заповнено. Натисніть «Редагувати».")}</p>
                )}
              </section>
          </>

          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-semibold">
                {t("Звіти для клієнта")} · {data.reports.length}
              </h2>
              {data.reports.length >= 2 && (
                <Link href={`/compare?ids=${data.reports.slice(0, 4).map((r) => r.id).join(",")}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-text hover:underline">
                  <Columns3 className="size-4" /> {t("Порівняти")}
                </Link>
              )}
            </div>
            {data.reports.length > 0 ? (
              <ul className="mb-4 divide-y divide-line">
                {data.reports.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 py-2">
                    <FileText className="size-4 shrink-0 text-muted" />
                    <Link href={`/report/${r.id}`} className="min-w-0 flex-1 truncate text-sm font-semibold hover:underline">
                      {r.title || t("Звіт")}
                    </Link>
                    {c.outcome?.kind === "bought" && c.outcome.reportId === r.id ? (
                      <span className="shrink-0 rounded-full bg-good-bg px-2 py-0.5 text-[11px] font-semibold text-good">{t("куплено")}</span>
                    ) : c.outcome ? (
                      <span className="shrink-0 rounded-full bg-panel2 px-2 py-0.5 text-[11px] font-semibold text-muted">{t("не куплено")}</span>
                    ) : null}
                    <ShareState id={r.id} />
                    <span className="shrink-0 text-xs text-muted">{formatDate(r.createdAt)}</span>
                    <button type="button" aria-label={t("Відв'язати звіт")} title={t("Відв'язати звіт")} onClick={() => void link(r.id, null)} className="rounded-lg p-1.5 text-muted hover:bg-panel2 hover:text-ink">
                      <Unlink className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-4 text-sm text-muted">{t("Ще немає звітів. Запустіть новий аналіз для клієнта або прив'яжіть готовий звіт.")}</p>
            )}
            {free.length > 0 && (
              <div className="flex flex-wrap items-end gap-2">
                <label className="min-w-0 flex-1">
                  <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Прив'язати готовий звіт")}</span>
                  <Select value={attach} onChange={setAttach} placeholder={t("Оберіть звіт")} options={free.map((r) => ({ value: r.id, label: `${lotTitle(r.lot)} · ${formatDate(r.createdAt)}` }))} />
                </label>
                <Button variant="secondary" disabled={!attach} onClick={() => void link(attach, c.id)}>
                  {t("Прив'язати")}
                </Button>
              </div>
            )}
          </section>

          {portal && <PortalCard client={c} portal={portal} onChange={setPortal} />}
          {portal && <OffersCard clientId={c.id} reports={data.reports} portal={portal} onChange={setPortal} />}

          <Button
            variant="danger"
            onClick={async () => {
              if (!(await confirmDialog({ title: t("Видалити клієнта «{v0}»?", { v0: c.name }), message: t("Записи й файли клієнта буде видалено. Звіти залишаться, але без прив'язки."), confirmLabel: t("Видалити"), tone: "danger" }))) return;
              try {
                await deleteClient(c.id);
                router.replace("/clients");
              } catch (e) {
                setError(userMessage(e));
              }
            }}
          >
            <Trash2 className="size-4" /> {t("Видалити клієнта")}
          </Button>
        </div>

        <div className="space-y-5">
          {portal && PORTAL_STATUSES_WITH_JOURNEY.includes(c.status) && <JourneyCard clientId={c.id} portal={portal} onChange={setPortal} />}
          <QuickMarks client={c} onSaved={() => void load()} />
          <MessageCard client={c} />
          <ClientMatches clientId={c.id} hasWish={Boolean(c.wish.cars.trim())} />
          {canAudit && <ClientHistory clientId={c.id} />}
          <section className="card p-5">
            <h2 className="mb-4 font-semibold">{t("Новий запис")}</h2>
            <EventComposer clientId={c.id} onSaved={() => void load()} />
          </section>
          <section className="card p-5">
            <h2 className="mb-4 font-semibold">{t("Історія взаємодії")}</h2>
            <Timeline events={data.events} onToggle={(e, done) => void toggle(e, done)} />
          </section>
          <p className="flex items-start gap-2 text-xs text-muted">
            <ExternalLink className="mt-0.5 size-3.5 shrink-0" />
            {t("Кнопки Telegram, Viber і WhatsApp відкривають чат із клієнтом. Важливе з переписки додайте сюди записом або скриншотом, щоб команда бачила історію.")}
          </p>
        </div>
      </div>
    </div>
  );
}

function ShareState({ id }: { id: string }) {
  const share = useReports().find((r) => r.id === id)?.share;
  if (!share) return null;
  return (
    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${share.views > 0 ? "bg-good-bg text-good" : "bg-panel2 text-muted"}`}>
      {share.views > 0 ? t("клієнт відкрив · {v0}", { v0: share.views }) : t("надіслано, не відкривав")}
    </span>
  );
}
