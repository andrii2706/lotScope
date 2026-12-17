"use client";

import { Check, ImagePlus, Route, Undo2, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Select, confirmDialog, toast } from "@/components/ui";
import { preparePhoto } from "@/lib/client/images";
import { addJourneyStep, removeJourneyStep } from "@/lib/client/portal";
import { userMessage } from "@/lib/shared/errors";
import { fmtDate, t } from "@/lib/shared/i18n";
import { JOURNEY_LABEL, JOURNEY_NOTE_MAX, JOURNEY_PHOTO_MAX, JOURNEY_STEPS, currentJourney, nextJourneyStep } from "@/lib/shared/portal";
import type { JourneyStep, PortalState } from "@/types/portal";

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

export function JourneyCard({ clientId, portal, onChange }: { clientId: string; portal: PortalState; onChange: (p: PortalState | null) => void }) {
  const next = nextJourneyStep(portal.journey);
  const [step, setStep] = useState<JourneyStep | "">(next ?? "");
  const [at, setAt] = useState(today);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const current = currentJourney(portal.journey);
  const last = portal.journey.find((e) => JOURNEY_STEPS.indexOf(e.step) === current);
  const chosen = step || next;

  const pickPhoto = async (f: File | undefined) => {
    if (!f) return;
    try {
      const prepared = await preparePhoto(f);
      if (prepared.cover.length > JOURNEY_PHOTO_MAX) throw new Error("too big");
      setPhoto(prepared.cover);
    } catch {
      toast({ title: t("Не вдалося додати фото"), body: t("Оберіть JPEG, PNG або WEBP."), tone: "bad" });
    }
  };

  const save = async () => {
    if (!chosen) return;
    setBusy(true);
    try {
      const res = await addJourneyStep(clientId, { step: chosen, at, note: note.trim(), photo, notify: notify && portal.enabled });
      onChange(res.portal);
      const after = res.portal ? nextJourneyStep(res.portal.journey) : null;
      setStep(after ?? "");
      setNote("");
      setPhoto(null);
      const sent = [res.notified.email && t("листом"), res.notified.telegram && "Telegram"].filter(Boolean).join(", ");
      toast({ title: t("Етап збережено"), body: sent ? t("Клієнта повідомлено: {v0}.", { v0: sent }) : undefined, tone: "good" }, 3500);
    } catch (e) {
      toast({ title: t("Не вдалося зберегти."), body: userMessage(e), tone: "bad" });
    } finally {
      setBusy(false);
    }
  };

  const undo = async () => {
    if (!last) return;
    if (!(await confirmDialog({ title: t("Скасувати етап «{v0}»?", { v0: JOURNEY_LABEL[last.step] }), message: t("Клієнт більше не бачитиме цей етап у кабінеті."), confirmLabel: t("Скасувати етап"), tone: "danger" }))) return;
    try {
      const res = await removeJourneyStep(clientId, last.id);
      onChange(res.portal);
      setStep(last.step);
    } catch (e) {
      toast({ title: t("Не вдалося зберегти."), body: userMessage(e), tone: "bad" });
    }
  };

  return (
    <section className="card p-5">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Route className="size-4 text-muted" /> {t("Шлях авто")}
        </h2>
        {portal.car && <span className="min-w-0 truncate text-[13px] text-muted">{portal.car}</span>}
      </div>
      <ol className="space-y-1.5 text-sm">
        {JOURNEY_STEPS.map((s, i) => {
          const entry = portal.journey.find((e) => e.step === s);
          const on = i === current;
          return (
            <li key={s} className={`flex items-center gap-2 ${entry ? "" : "text-muted"} ${on ? "font-bold text-accent-text" : ""}`}>
              <span className={`grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${entry ? "bg-accent text-accent-ink" : "bg-panel2"}`}>{entry ? <Check className="size-3" /> : i + 1}</span>
              <span className="min-w-0 flex-1">
                {JOURNEY_LABEL[s]}
                {entry?.note && <span className="block truncate text-xs font-normal text-muted">{entry.note}</span>}
              </span>
              {entry?.photo && (
                <a href={entry.photo} target="_blank" rel="noreferrer" className="shrink-0">
                  <img src={entry.photo} alt={t("Фото етапу")} className="size-8 rounded object-cover" />
                </a>
              )}
              {entry && <span className="shrink-0 text-xs font-normal text-muted">{fmtDate(`${entry.at}T12:00:00Z`, { day: "2-digit", month: "2-digit" })}</span>}
              {on && (
                <button type="button" onClick={() => void undo()} aria-label={t("Скасувати етап")} title={t("Скасувати етап")} className="btn btn-ghost btn-xs btn-square shrink-0 text-muted">
                  <Undo2 className="size-3.5" />
                </button>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-4 space-y-3 border-t border-line pt-4">
        <p className="font-semibold">{next ? t("Наступний етап: {v0}", { v0: JOURNEY_LABEL[next] }) : t("Авто передано клієнту")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[13px] font-medium">{t("Етап")}</span>
            <Select value={chosen ?? ""} onChange={(v) => setStep(v as JourneyStep)} options={JOURNEY_STEPS.map((s) => ({ value: s, label: JOURNEY_LABEL[s] }))} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[13px] font-medium">{t("Дата")}</span>
            <input type="date" value={at} max={today()} onChange={(e) => setAt(e.target.value)} className="input w-full" />
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-[13px] font-medium">{t("Примітка для клієнта")}</span>
          <input value={note} maxLength={JOURNEY_NOTE_MAX} onChange={(e) => setNote(e.target.value)} placeholder={t("Наприклад, документи подано, чекаємо 2–3 дні")} className="input w-full" />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void pickPhoto(e.target.files?.[0]).finally(() => (e.target.value = ""))} />
          {photo ? (
            <span className="inline-flex items-center gap-2">
              <img src={photo} alt={t("Фото етапу")} className="size-10 rounded object-cover" />
              <button type="button" onClick={() => setPhoto(null)} aria-label={t("Прибрати фото")} className="btn btn-ghost btn-xs btn-square">
                <X className="size-3.5" />
              </button>
            </span>
          ) : (
            <Button variant="secondary" onClick={() => file.current?.click()}>
              <ImagePlus className="size-4" /> {t("Додати фото")}
            </Button>
          )}
        </div>
        <label className={`flex items-center gap-2 text-sm ${portal.enabled ? "" : "text-muted"}`}>
          <input type="checkbox" className="checkbox checkbox-sm checkbox-primary" checked={notify && portal.enabled} disabled={!portal.enabled} onChange={(e) => setNotify(e.target.checked)} />
          {portal.enabled ? t("Повідомити клієнта") : t("Увімкніть кабінет клієнта, щоб надсилати сповіщення")}
        </label>
        <Button disabled={busy || !chosen || !at} onClick={() => void save()}>
          {busy ? <span className="loading loading-ring loading-sm" /> : <Check className="size-4" />} {t("Перевести на етап")}
        </Button>
      </div>
    </section>
  );
}
