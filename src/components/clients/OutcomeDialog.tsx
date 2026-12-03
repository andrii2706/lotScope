"use client";

import { CircleCheck, LoaderCircle, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, NumberInput, Select, toast } from "@/components/ui";
import { getClient, updateClient } from "@/lib/client/clients";
import { closeOutcome, useOutcomeRequest, type OutcomeRequest } from "@/lib/client/outcome";
import { useReports } from "@/lib/client/store";
import { STATUS_LABEL } from "@/lib/shared/clients";
import { calculate, usd } from "@/lib/shared/calc";
import { useCostSettings } from "@/lib/client/rates";
import { userMessage } from "@/lib/shared/errors";
import { fmtDate, t } from "@/lib/shared/i18n";
import { LOST_REASONS, LOST_REASON_LABEL } from "@/lib/shared/outcome";
import type { ClientReportLink, LostReason } from "@/types/clients";

const OTHER = "__other";
const today = () => new Date().toISOString().slice(0, 10);

export function OutcomeHost() {
  const req = useOutcomeRequest();
  if (!req) return null;
  return <OutcomeDialog key={`${req.client.id}-${req.status}`} req={req} />;
}

function OutcomeDialog({ req }: { req: OutcomeRequest }) {
  const { client, status } = req;
  const bought = status !== "lost";
  const prev = client.outcome;
  const storeReports = useReports();
  const [reports, setReports] = useState<ClientReportLink[] | null>(null);
  const [reportId, setReportId] = useState(prev?.kind === "bought" ? (prev.reportId ?? OTHER) : "");
  const [car, setCar] = useState(prev?.kind === "bought" && !prev.reportId ? prev.car : "");
  const [price, setPrice] = useState(prev?.kind === "bought" ? prev.priceUsd : 0);
  const [reason, setReason] = useState<LostReason | "">(prev?.kind === "lost" ? prev.reason : "");
  const [note, setNote] = useState(prev?.note ?? "");
  const [date, setDate] = useState((prev?.at ?? "").slice(0, 10) || today());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    getClient(client.id)
      .then((d) => {
        if (!alive) return;
        setReports(d.reports);
        setReportId((r) => r || (d.reports.length === 1 ? d.reports[0].id : d.reports.length ? "" : OTHER));
      })
      .catch(() => alive && setReports([]));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeOutcome(null);
    document.addEventListener("keydown", onKey);
    window.setTimeout(() => panel.current?.querySelector<HTMLElement>("input, button")?.focus(), 30);
    return () => {
      alive = false;
      document.removeEventListener("keydown", onKey);
    };
  }, [client.id]);

  const pickedReport = storeReports.find((r) => r.id === reportId);
  const settings = useCostSettings();
  const suggested = pickedReport && !pickedReport.status ? Math.round(calculate(pickedReport.lot, settings, pickedReport.overrides, { min: pickedReport.analysis.repairMinUsd, max: pickedReport.analysis.repairMaxUsd }).totalMidUsd / 100) * 100 : 0;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (bought && !reportId) return setError(t("Оберіть звіт авто, яке купив клієнт, або «Інше авто»."));
    if (bought && reportId === OTHER && !car.trim()) return setError(t("Вкажіть, яке авто купив клієнт."));
    if (!bought && !reason) return setError(t("Оберіть причину відмови."));
    setBusy(true);
    setError("");
    const at = new Date(`${date}T12:00:00`).toISOString();
    try {
      const { client: saved } = await updateClient(client.id, {
        status,
        outcome: bought
          ? { kind: "bought", reportId: reportId === OTHER ? null : reportId, car: reportId === OTHER ? car.trim() : "", priceUsd: Math.round(price), note: note.trim(), at }
          : { kind: "lost", reason: reason as LostReason, note: note.trim(), at },
      });
      toast({ title: bought ? t("Угоду записано") : t("Відмову записано"), body: client.name, tone: bought ? "good" : "info" }, 3500);
      closeOutcome(saved);
    } catch (err) {
      setError(userMessage(err, t("Не вдалося зберегти.")));
      setBusy(false);
    }
  }

  return (
    <div className="no-print modal modal-open modal-bottom z-50 sm:modal-middle" onPointerDown={(e) => e.target === e.currentTarget && closeOutcome(null)}>
      <div ref={panel} role="dialog" aria-modal="true" aria-label={bought ? t("Клієнт купив авто") : t("Клієнт відмовився")} className="modal-box max-h-[92vh] w-full max-w-lg border border-base-300 p-5">
        <div className="mb-1 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">{bought ? t("Клієнт купив авто") : t("Клієнт відмовився")}</h2>
            <p className="text-sm text-muted">
              {client.name} · {t("новий етап")}: {STATUS_LABEL[status]}
            </p>
          </div>
          <button type="button" aria-label={t("Закрити")} onClick={() => closeOutcome(null)} className="rounded-lg p-2 text-muted hover:bg-panel2 hover:text-ink">
            <X className="size-4" />
          </button>
        </div>
        <form onSubmit={save} noValidate className="mt-4 space-y-4">
          {bought ? (
            <>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium">{t("Яке авто купив")}</span>
                {!reports ? (
                  <p className="text-sm text-muted">{t("Завантажую…")}</p>
                ) : (
                  <Select
                    value={reportId}
                    onChange={setReportId}
                    placeholder={t("Оберіть звіт")}
                    options={[...reports.map((r) => ({ value: r.id, label: `${r.title || t("Звіт")} · ${fmtDate(r.createdAt, { day: "numeric", month: "short" })}` })), { value: OTHER, label: t("Інше авто, без звіту") }]}
                  />
                )}
              </label>
              {reportId === OTHER && (
                <label className="block">
                  <span className="mb-1.5 block text-[13px] font-medium">{t("Авто")}</span>
                  <input className="input w-full" value={car} maxLength={120} onChange={(e) => setCar(e.target.value)} placeholder="2019 BMW X5" />
                </label>
              )}
              {pickedReport && <p className="text-xs text-muted">{[pickedReport.lot.lotNumber && `${t("Лот")} ${pickedReport.lot.lotNumber}`, pickedReport.lot.vin].filter(Boolean).join(" · ")}</p>}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-[13px] font-medium">{t("Сума угоди під ключ")}</span>
                  <NumberInput value={price} onChange={setPrice} suffix="$" />
                  {suggested > 0 && price !== suggested && (
                    <button type="button" onClick={() => setPrice(suggested)} className="mt-1 text-xs font-semibold text-accent-text hover:underline">
                      {t("Підставити зі звіту: {v0}", { v0: usd(suggested) })}
                    </button>
                  )}
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[13px] font-medium">{t("Дата покупки")}</span>
                  <input type="date" className="input w-full" value={date} max={today()} onChange={(e) => setDate(e.target.value || today())} />
                </label>
              </div>
            </>
          ) : (
            <>
              <fieldset>
                <legend className="mb-1.5 block text-[13px] font-medium">{t("Чому не купив")}</legend>
                <div role="radiogroup" className="flex flex-wrap gap-2">
                  {LOST_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      role="radio"
                      aria-checked={reason === r}
                      onClick={() => setReason(r)}
                      className={`rounded-full border px-3 py-1.5 text-[13px] font-semibold transition ${reason === r ? "border-accent-text bg-accent text-accent-ink" : "border-line2 hover:bg-panel2"}`}
                    >
                      {LOST_REASON_LABEL[r]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium">{t("Дата")}</span>
                <input type="date" className="input w-full" value={date} max={today()} onChange={(e) => setDate(e.target.value || today())} />
              </label>
            </>
          )}
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium">{t("Коментар (необов'язково)")}</span>
            <textarea className="textarea w-full min-h-16 !text-sm" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          </label>
          {error && (
            <p role="alert" className="text-sm font-semibold text-bad">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? <LoaderCircle className="size-4 animate-spin" /> : <CircleCheck className="size-4" />} {t("Зберегти")}
            </Button>
            <Button variant="secondary" onClick={() => closeOutcome(null)}>
              {t("Скасувати")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
