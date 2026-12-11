"use client";

import { Camera, ImagePlus, ScanEye, X } from "lucide-react";
import { useRef, useState } from "react";
import { Lightbox } from "@/components/ui/Lightbox";
import { MAX_PHOTOS } from "@/lib/shared/defaults";
import { preparePhoto } from "@/lib/client/images";
import { userMessage } from "@/lib/shared/errors";
import type { PreparedPhoto } from "@/types/system";
import { t, L } from "@/lib/shared/i18n";

const TIPS = L(["Зона удару зблизька", "Салон", "Усі чотири боки", "Днище", "Відчинені двері з боку удару"]);

export function PhotoUploader({
  photos,
  onChange,
  disabled,
  marks = {},
}: {
  photos: PreparedPhoto[];
  onChange: (photos: PreparedPhoto[]) => void;
  disabled?: boolean;
  marks?: Record<number, string>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState<number | null>(null);

  async function add(files: FileList | File[]) {
    const images = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) return;
    const room = MAX_PHOTOS - photos.length;
    setError(images.length > room ? t("Можна додати не більше {v0} фото.", { v0: MAX_PHOTOS }) : "");
    setBusy(true);
    const prepared: PreparedPhoto[] = [];
    for (const file of images.slice(0, Math.max(0, room))) {
      try {
        prepared.push(await preparePhoto(file));
      } catch (e) {
        setError(userMessage(e, t("Не вдалося обробити фото.")));
      }
    }
    onChange([...photos, ...prepared]);
    setBusy(false);
  }

  const full = photos.length >= MAX_PHOTOS;
  const empty = photos.length === 0;

  return (
    <div
      onPaste={(e) => {
        if (e.clipboardData.files.length > 0) {
          e.preventDefault();
          void add(e.clipboardData.files);
        }
      }}
    >
      <button
        type="button"
        disabled={disabled || full}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void add(e.dataTransfer.files);
        }}
        className={`group flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 text-center transition disabled:cursor-not-allowed disabled:opacity-60 ${
          empty ? "py-10 sm:py-12" : "py-6"
        } ${
          dragging
            ? "border-accent-text bg-accent-text/10"
            : "border-line2 bg-paper hover:border-accent-text/70 hover:bg-accent-text/[0.04]"
        }`}
      >
        <span className="mb-3 grid size-12 place-items-center rounded-xl bg-accent text-accent-ink transition group-hover:scale-105">
          {busy ? (
            <span aria-hidden className="loading loading-ring loading-md" />
          ) : (
            <ImagePlus className="size-6" strokeWidth={2} />
          )}
        </span>
        <span className="text-base font-semibold">
          {busy
            ? t("Обробляю фото…")
            : full
              ? t("Додано максимум фото")
              : empty
                ? t("Перетягніть фото лота сюди")
                : t("Додати ще фото")}
        </span>
        <span className="mt-1 max-w-sm text-sm text-muted">
          {empty
            ? t("або натисніть, щоб вибрати. Скриншоти з аукціону можна вставити через Ctrl+V. До {v0} фото.", { v0: MAX_PHOTOS })
            : t("Додано {v0} з {v1}", { v0: photos.length, v1: MAX_PHOTOS })}
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files) void add(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          if (e.target.files) void add(e.target.files);
          e.target.value = "";
        }}
      />
      {!full && (
        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => cameraRef.current?.click()}
          className="mt-2.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line2 bg-surface text-sm font-semibold transition hover:bg-panel2 disabled:opacity-60 sm:hidden"
        >
          <Camera className="size-4" /> {t("Зняти на камеру")}
        </button>
      )}

      {error && <p className="mt-2 text-sm font-semibold text-bad">{error}</p>}

      {photos.length > 0 && (
        <ul className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {photos.map((photo, i) => (
            <li key={photo.id} className={`group relative overflow-hidden rounded-xl border ${marks[i] ? "border-secondary ring-2 ring-secondary" : "border-line2"}`}>
              <button type="button" aria-label={t("Збільшити фото {v0}", { v0: i + 1 })} onClick={() => setZoom(i)} className="block w-full cursor-zoom-in">
                <img src={photo.thumb} alt={t("Фото {v0}", { v0: i + 1 })} className="aspect-[4/3] w-full object-cover" />
              </button>
              <span className="absolute left-1.5 top-1.5 rounded-md bg-scrim px-1.5 text-[11px] font-bold leading-5 text-white backdrop-blur">
                {i + 1}
              </span>
              {marks[i] && (
                <span className="absolute bottom-1.5 left-1.5 flex max-w-[calc(100%-12px)] items-center gap-1 truncate rounded-md bg-secondary px-1.5 text-[11px] font-bold leading-5 text-secondary-content">
                  <ScanEye className="size-3.5 shrink-0" />
                  {marks[i]}
                </span>
              )}
              <button
                type="button"
                disabled={disabled}
                aria-label={t("Прибрати фото {v0}", { v0: i + 1 })}
                onClick={() => onChange(photos.filter((p) => p.id !== photo.id))}
                className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-md bg-scrim text-white backdrop-blur transition hover:bg-bad hover:text-on-ink"
              >
                <X className="size-3.5" strokeWidth={3} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {zoom !== null && (
        <Lightbox images={photos.map((p) => `data:image/jpeg;base64,${p.data}`)} index={Math.min(zoom, photos.length - 1)} onClose={() => setZoom(null)} onIndex={setZoom} />
      )}

      <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="mr-1 font-bold text-muted">{t("Найкорисніші кадри:")}</span>
        {TIPS.map((tip) => (
          <span key={tip} className="rounded-full bg-panel2 px-2.5 py-1 font-semibold text-muted">
            {t(tip)}
          </span>
        ))}
      </div>
    </div>
  );
}
