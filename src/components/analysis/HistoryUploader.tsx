"use client";

import { FileText, ImageIcon, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { preparePhoto } from "@/lib/client/images";
import { userMessage } from "@/lib/shared/errors";
import type { HistoryFile } from "@/types/report";
import { t } from "@/lib/shared/i18n";

export const MAX_HISTORY_FILES = 4;
const MAX_PDF_BYTES = 3 * 1024 * 1024;

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      resolve(url.slice(url.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error(t("Не вдалося прочитати {v0}", { v0: file.name })));
    reader.readAsDataURL(file);
  });
}

export function HistoryUploader({
  files,
  onChange,
  disabled,
}: {
  files: HistoryFile[];
  onChange: (files: HistoryFile[]) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function add(list: FileList | null) {
    if (!list || list.length === 0) return;
    const incoming = Array.from(list);
    const room = MAX_HISTORY_FILES - files.length;
    setError(incoming.length > room ? t("Можна додати не більше {v0} файлів.", { v0: MAX_HISTORY_FILES }) : "");
    setBusy(true);
    const added: HistoryFile[] = [];
    for (const file of incoming.slice(0, Math.max(0, room))) {
      try {
        if (file.type === "application/pdf") {
          if (file.size > MAX_PDF_BYTES) {
            setError(t("{v0}: PDF більший за 3 МБ. Збережіть звіт скриншотами сторінок.", { v0: file.name }));
            continue;
          }
          added.push({ name: file.name, mediaType: "application/pdf", data: await readBase64(file) });
        } else if (file.type.startsWith("image/")) {
          const photo = await preparePhoto(file);
          added.push({ name: file.name, mediaType: "image/jpeg", data: photo.data });
        } else {
          setError(t("{v0}: підтримуються PDF і зображення.", { v0: file.name }));
        }
      } catch (e) {
        setError(userMessage(e, t("Не вдалося обробити файл.")));
      }
    }
    onChange([...files, ...added]);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        disabled={disabled || busy || files.length >= MAX_HISTORY_FILES}
        onClick={() => inputRef.current?.click()}
        className="flex w-full items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-line2 bg-paper px-4 py-5 text-sm font-bold text-muted transition hover:border-accent-text/60 hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? <span aria-hidden className="loading loading-ring loading-sm" /> : <Upload className="size-5" />}
        {busy ? t("Обробляю…") : t("Додати Carfax чи AutoCheck: PDF або скриншоти")}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/*"
        multiple
        hidden
        onChange={(e) => add(e.target.files)}
      />

      {error && <p className="text-sm font-semibold text-bad">{error}</p>}

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-panel2 text-accent-text">
                {f.mediaType === "application/pdf" ? <FileText className="size-4" /> : <ImageIcon className="size-4" />}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{f.name}</span>
              <button
                type="button"
                aria-label={t("Прибрати {v0}", { v0: f.name })}
                disabled={disabled}
                onClick={() => onChange(files.filter((_, j) => j !== i))}
                className="grid size-8 place-items-center rounded-lg text-muted hover:bg-panel2 hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
