"use client";

import { Paperclip, Send, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Field } from "@/components/ui";
import { EVENT_KINDS, KIND_LABEL } from "@/lib/shared/clients";
import { KIND_ICON } from "./kindIcons";
import { addClientEvent, fileToUpload, uploadClientFile } from "@/lib/client/clients";
import { fromLocalInput, toLocalInput } from "@/lib/client/dates";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import type { ClientEventKind } from "@/types/clients";

type Kind = Exclude<ClientEventKind, "status">;
type Upload = { name: string; mediaType: string; data: string };

const MAX_FILES = 6;

export function EventComposer({ clientId, onSaved }: { clientId: string; onSaved: () => void }) {
  const [kind, setKind] = useState<Kind>("call");
  const [body, setBody] = useState("");
  const [happenedAt, setHappenedAt] = useState(() => toLocalInput(Date.now()));
  const [nextStep, setNextStep] = useState("");
  const [nextAt, setNextAt] = useState("");
  const [files, setFiles] = useState<Upload[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function pick(list: FileList | null) {
    if (!list) return;
    setError("");
    const added: Upload[] = [];
    for (const f of Array.from(list).slice(0, MAX_FILES - files.length)) {
      try {
        added.push(await fileToUpload(f));
      } catch (e) {
        setError(userMessage(e, t("Не вдалося обробити файл.")));
      }
    }
    setFiles((prev) => [...prev, ...added]);
    if (input.current) input.current.value = "";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!body.trim() && !nextStep.trim()) return setError(t("Опишіть, про що говорили, або вкажіть наступний крок."));
    if (nextStep.trim() && !nextAt) return setError(t("Вкажіть дату наступного кроку."));
    setBusy(true);
    setError("");
    try {
      const { id } = await addClientEvent(clientId, { kind, body, happenedAt: fromLocalInput(happenedAt), nextStep, nextAt: fromLocalInput(nextAt) });
      for (const f of files) await uploadClientFile(clientId, f, id);
      setBody("");
      setNextStep("");
      setNextAt("");
      setFiles([]);
      setHappenedAt(toLocalInput(Date.now()));
      onSaved();
    } catch (err) {
      setError(userMessage(err, t("Не вдалося зберегти запис.")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div role="radiogroup" aria-label={t("Тип контакту")} className="flex flex-wrap gap-1.5">
        {EVENT_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => setKind(k)}
            className={`btn btn-sm gap-1.5 rounded-full ${kind === k ? "btn-primary" : "border-base-300 bg-base-100 font-medium text-muted"}`}
          >
            {(() => {
              const Icon = KIND_ICON[k];
              return <Icon className="size-3.5" />;
            })()}
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <Field label={kind === "note" ? t("Нотатка") : t("Про що говорили")}>
        <textarea
          className="textarea w-full min-h-24 py-2.5"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t("Клієнт погодився на BMW X5 2019, просить фото порогів, бюджет до 28 000 $")}
        />
      </Field>
      <Field label={t("Наступний крок")}>
        <input className="input w-full" value={nextStep} onChange={(e) => setNextStep(e.target.value)} placeholder={t("Надіслати 3 варіанти лотів")} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("Коли")}>
          <input className="input w-full" type="datetime-local" value={happenedAt} onChange={(e) => setHappenedAt(e.target.value)} />
        </Field>
        <Field label={t("До коли")}>
          <input className="input w-full" type="datetime-local" value={nextAt} onChange={(e) => setNextAt(e.target.value)} />
        </Field>
      </div>
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="inline-flex items-center gap-1.5 rounded-full bg-panel2 py-1 pl-3 pr-1 text-xs font-semibold">
              {f.name}
              <button type="button" aria-label={t("Прибрати {v0}", { v0: f.name })} onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))} className="rounded-full p-1 hover:bg-line">
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm font-bold text-bad">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy}>
          {busy ? <span aria-hidden className="loading loading-ring loading-sm" /> : <Send className="size-4" />} {t("Додати запис")}
        </Button>
        <Button variant="secondary" onClick={() => input.current?.click()} disabled={busy || files.length >= MAX_FILES}>
          <Paperclip className="size-4" /> {t("Скриншот чи файл")}
        </Button>
        <span className="text-xs text-muted">{t("PDF або зображення, до {v0} файлів", { v0: MAX_FILES })}</span>
        <input ref={input} type="file" accept="application/pdf,image/*" multiple hidden onChange={(e) => void pick(e.target.files)} />
      </div>
    </form>
  );
}
