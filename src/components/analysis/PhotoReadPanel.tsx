"use client";

import { CircleAlert, Eye, ScanEye } from "lucide-react";
import { readingText } from "@/lib/shared/odometer";
import type { PhotoReadState } from "@/lib/client/photoRead";
import type { LotInput, OdometerReading } from "@/types/report";
import { t } from "@/lib/shared/i18n";

export function PhotoNo({ photo, onPeek, label }: { photo: number; onPeek: (index: number) => void; label?: string }) {
  if (!photo) return null;
  return (
    <button
      type="button"
      onClick={() => onPeek(photo - 1)}
      className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold text-accent-text transition hover:bg-primary/20"
    >
      <Eye className="size-3.5" />
      {label ?? t("фото №{v0}", { v0: photo })}
    </button>
  );
}

function Conflict({
  title,
  text,
  take,
  keep,
  photo,
  onTake,
  onKeep,
  onPeek,
}: {
  title: string;
  text: string;
  take: string;
  keep: string;
  photo: number;
  onTake: () => void;
  onKeep: () => void;
  onPeek: (index: number) => void;
}) {
  return (
    <div role="status" className="rounded-xl border border-warning/40 bg-warning/10 p-3.5">
      <p className="flex items-start gap-2 text-sm">
        <CircleAlert className="mt-0.5 size-4.5 shrink-0 text-warn" />
        <span>
          <b className="block">{title}</b>
          <span className="text-ink/80">{text}</span>
        </span>
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={onTake} className="btn btn-primary btn-sm">
          {take}
        </button>
        <button type="button" onClick={onKeep} className="btn btn-sm">
          {keep}
        </button>
        <PhotoNo photo={photo} onPeek={onPeek} label={t("Показати фото №{v0}", { v0: photo })} />
      </div>
    </div>
  );
}

export function PhotoReadPanel({
  state,
  lot,
  mileageConflict,
  vinConflict,
  onTakeMileage,
  onKeepMileage,
  onTakeVin,
  onKeepVin,
  onPeek,
}: {
  state: PhotoReadState;
  lot: LotInput;
  mileageConflict: OdometerReading | null;
  vinConflict: { value: string; photo: number } | null;
  onTakeMileage: () => void;
  onKeepMileage: () => void;
  onTakeVin: () => void;
  onKeepVin: () => void;
  onPeek: (index: number) => void;
}) {
  if (state.status === "idle" || state.status === "off") return null;
  if (state.status === "reading") {
    return (
      <p role="status" className="mt-4 flex items-center gap-2.5 rounded-xl bg-panel2 px-3.5 py-3 text-sm text-muted">
        <span aria-hidden className="loading loading-ring loading-sm text-accent-text" />
        {t("Читаю фото: шукаю панель приладів і VIN…")}
      </p>
    );
  }
  if (state.status === "failed") {
    return <p className="mt-4 rounded-xl bg-panel2 px-3.5 py-3 text-sm text-muted">{t("Не вдалося прочитати фото. Впишіть пробіг і VIN вручну.")}</p>;
  }
  if (state.status !== "done") return null;
  const { odometer, vin } = state.reading;
  const found = [
    odometer ? (odometer.photo ? t("пробіг — фото №{v0}", { v0: odometer.photo }) : t("пробіг")) : "",
    vin ? (vin.photo ? t("VIN — фото №{v0}", { v0: vin.photo }) : "VIN") : "",
  ].filter(Boolean);
  return (
    <div className="mt-4 space-y-3">
      {found.length > 0 ? (
        <p role="status" className="flex items-start gap-2.5 rounded-xl border border-secondary/60 bg-secondary/15 px-3.5 py-3 text-sm">
          <ScanEye className="mt-0.5 size-4.5 shrink-0" />
          <span>
            <b>{t("Прочитали фото:")}</b> {found.join(", ")}. {t("Порожні поля заповнили — перевірте.")}
          </span>
        </p>
      ) : (
        <p role="status" className="rounded-xl bg-panel2 px-3.5 py-3 text-sm text-muted">
          {t("На фото не знайшли панель приладів чи табличку з VIN.")}
        </p>
      )}
      {mileageConflict && (
        <Conflict
          title={t("Пробіг у лоті {v0}, а на фото панелі — {v1}.", {
            v0: readingText(lot.mileage, lot.mileageUnit),
            v1: readingText(mileageConflict.value, mileageConflict.unit),
          })}
          text={t("Можлива помилка в оголошенні або скручений пробіг. Що б ви не обрали, розбіжність потрапить у звіт як ризик.")}
          take={t("Взяти з фото: {v0}", { v0: readingText(mileageConflict.value, mileageConflict.unit) })}
          keep={t("Лишити {v0}", { v0: readingText(lot.mileage, lot.mileageUnit) })}
          photo={mileageConflict.photo}
          onTake={onTakeMileage}
          onKeep={onKeepMileage}
          onPeek={onPeek}
        />
      )}
      {vinConflict && (
        <Conflict
          title={t("VIN у картці лота не збігається з VIN на фото.")}
          text={t("У картці {v0}, на фото {v1}. Звірте VIN перед ставкою.", { v0: lot.vin, v1: vinConflict.value })}
          take={t("Взяти VIN з фото")}
          keep={t("Лишити з картки")}
          photo={vinConflict.photo}
          onTake={onTakeVin}
          onKeep={onKeepVin}
          onPeek={onPeek}
        />
      )}
    </div>
  );
}

export function MileageMissing({
  state,
  exempt,
  onExempt,
}: {
  state: PhotoReadState;
  exempt: boolean;
  onExempt: (value: boolean) => void;
}) {
  const looked = state.status === "done" && !state.reading.odometer;
  return (
    <div className="col-span-2 rounded-xl bg-panel2 px-3.5 py-3 text-sm sm:col-span-6">
      {!exempt && (
        <p className="text-ink/80">
          {looked
            ? t("Пробіг не вказано, і панелі приладів на фото немає. Додайте фото панелі або впишіть пробіг вручну.")
            : t("Пробіг не вказано. Впишіть його з оголошення або додайте фото панелі приладів — прочитаємо автоматично.")}
        </p>
      )}
      <label className={`flex items-center gap-2.5 font-medium ${exempt ? "" : "mt-2.5"}`}>
        <input type="checkbox" className="checkbox checkbox-sm checkbox-primary" checked={exempt} onChange={(e) => onExempt(e.target.checked)} />
        {t("Пробіг невідомий (EXEMPT)")}
      </label>
    </div>
  );
}

export function MileageAsk({ onFill, onSkip }: { onFill: () => void; onSkip: () => void }) {
  return (
    <div role="alert" className="mt-3 rounded-xl bg-neutral p-3 text-neutral-content" data-theme="dark">
      <p className="text-sm">{t("Пробіг не внесено — звіт покаже «не вказано».")}</p>
      <div className="mt-2.5 flex gap-2">
        <button type="button" onClick={onFill} className="btn btn-outline btn-sm flex-1">
          {t("Внести")}
        </button>
        <button type="button" onClick={onSkip} className="btn btn-secondary btn-sm flex-1">
          {t("Аналізувати так")}
        </button>
      </div>
    </div>
  );
}
