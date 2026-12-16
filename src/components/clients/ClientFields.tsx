"use client";

import { useState } from "react";
import { Field, NumberInput, Select } from "@/components/ui";
import { CHANNEL_LABEL, CONTACT_CHANNELS } from "@/lib/shared/clients";
import { t } from "@/lib/shared/i18n";
import { CLIENT_SOURCES, SOURCE_LABEL, isSource, sourceKey } from "@/lib/shared/sources";
import type { ClientInput, ClientOwnerOption, ClientWish } from "@/types/clients";
import { CHANNEL_ICON } from "./kindIcons";

function SourcePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const key = sourceKey(value);
  const [custom, setCustom] = useState(key === "other");
  const own = custom || key === "other";
  return (
    <div>
      <div role="radiogroup" aria-label={t("Звідки прийшов")} className="flex flex-wrap gap-1.5">
        {CLIENT_SOURCES.filter((s) => s !== "other").map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={!own && key === s}
            onClick={() => {
              setCustom(false);
              onChange(key === s && !own ? "" : s);
            }}
            className={`btn btn-sm rounded-full ${!own && key === s ? "btn-primary" : "border-base-300 bg-base-100 font-medium text-muted"}`}
          >
            {SOURCE_LABEL[s]}
          </button>
        ))}
        <button
          type="button"
          role="radio"
          aria-checked={own}
          onClick={() => {
            setCustom(true);
            if (isSource(value)) onChange("");
          }}
          className={`btn btn-sm rounded-full ${own ? "btn-primary" : "border-base-300 bg-base-100 font-medium text-muted"}`}
        >
          {SOURCE_LABEL.other}
        </button>
      </div>
      {own && (
        <input
          className="input input-sm mt-2 w-full"
          autoFocus
          value={isSource(value) ? "" : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t("Наприклад: виставка, партнерський автосервіс")}
          aria-label={t("Інше джерело")}
        />
      )}
    </div>
  );
}

export function ClientFields({
  value,
  onChange,
  owners,
  canAssign,
  invalidName,
}: {
  value: ClientInput;
  onChange: (next: ClientInput) => void;
  owners: ClientOwnerOption[];
  canAssign: boolean;
  invalidName?: boolean;
}) {
  const set = <K extends keyof ClientInput>(key: K, v: ClientInput[K]) => onChange({ ...value, [key]: v });
  const wish = <K extends keyof ClientWish>(key: K, v: ClientWish[K]) => onChange({ ...value, wish: { ...value.wish, [key]: v } });
  const any = { value: "", label: t("Будь-яке") };

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-3 text-sm font-semibold">{t("Контакти")}</legend>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={t("Ім'я клієнта")} required>
            <input className="input w-full" aria-invalid={invalidName} value={value.name} onChange={(e) => set("name", e.target.value)} placeholder={t("Олег Петренко")} />
          </Field>
          <Field label={t("Телефон")}>
            <input className="input w-full" type="tel" inputMode="tel" value={value.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+380 67 123 45 67" />
          </Field>
          <Field label="Telegram" hint={t("@нікнейм або залиште порожнім, тоді відкриємо за телефоном")}>
            <input className="input w-full" value={value.messenger} onChange={(e) => set("messenger", e.target.value)} placeholder="@username" />
          </Field>
          <Field label="Email">
            <input className="input w-full" type="email" value={value.email} onChange={(e) => set("email", e.target.value)} placeholder="client@gmail.com" />
          </Field>
          <Field label="Instagram" hint={t("@нікнейм або посилання на профіль Instagram")}>
            <input
              className="input w-full"
              value={value.instagram}
              onChange={(e) => set("instagram", e.target.value)}
              placeholder="@username"
              autoCapitalize="none"
              spellCheck={false}
            />
          </Field>
          {canAssign && owners.length > 1 && (
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Відповідальний менеджер")}</span>
              <Select value={value.ownerId ?? ""} onChange={(v) => set("ownerId", v)} options={owners.map((o) => ({ value: o.id, label: o.name }))} />
            </label>
          )}
        </div>
      </fieldset>

      <fieldset className="grid gap-5 lg:grid-cols-2">
        <div>
          <legend className="mb-2 text-[13px] font-medium">{t("Звідки прийшов")}</legend>
          <SourcePicker value={value.source} onChange={(v) => set("source", v)} />
          {sourceKey(value.source) === "instagram" && !value.instagram.trim() && (
            <p className="mt-2 text-xs text-muted">
              {t("Додайте Instagram клієнта, щоб швидко відкривати його профіль та Direct.")}
            </p>
          )}
        </div>
        <div>
          <p className="mb-2 text-[13px] font-medium">{t("Як зручніше зв'язуватися")}</p>
          <div role="radiogroup" aria-label={t("Як зручніше зв'язуватися")} className="flex flex-wrap gap-1.5">
            {CONTACT_CHANNELS.map((c) => {
              const Icon = CHANNEL_ICON[c];
              const on = value.channel === c;
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set("channel", on ? "" : c)}
                  className={`btn btn-sm gap-1.5 rounded-full ${on ? "btn-primary" : "border-base-300 bg-base-100 font-medium text-muted"}`}
                >
                  <Icon className="size-3.5" /> {CHANNEL_LABEL[c]}
                </button>
              );
            })}
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-sm font-semibold">{t("Яке авто хоче")}</legend>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t("Марка й модель")} hint={t("Кілька варіантів через кому. Перший піде в пошук лотів.")} className="sm:col-span-2">
            <input className="input w-full" value={value.wish.cars} onChange={(e) => wish("cars", e.target.value)} placeholder="BMW X5, Audi Q7" />
          </Field>
          <Field label={t("Рік від")}>
            <NumberInput value={value.wish.yearFrom} onChange={(v) => wish("yearFrom", Math.round(v))} placeholder="2018" />
          </Field>
          <Field label={t("Рік до")}>
            <NumberInput value={value.wish.yearTo} onChange={(v) => wish("yearTo", Math.round(v))} placeholder="2021" />
          </Field>
          <Field label={t("Бюджет під ключ")}>
            <NumberInput value={value.wish.budgetUsd} onChange={(v) => wish("budgetUsd", v)} suffix="$" placeholder="25000" />
          </Field>
          <Field label={t("Пробіг до")}>
            <NumberInput value={value.wish.maxMileageKm} onChange={(v) => wish("maxMileageKm", v)} suffix={t("км")} placeholder="120000" />
          </Field>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Пальне")}</span>
            <Select
              value={value.wish.fuel}
              onChange={(v) => wish("fuel", v)}
              options={[any, { value: "petrol", label: t("Бензин") }, { value: "diesel", label: t("Дизель") }, { value: "hybrid", label: t("Гібрид") }, { value: "electric", label: t("Електро") }]}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Коробка")}</span>
            <Select value={value.wish.transmission} onChange={(v) => wish("transmission", v)} options={[any, { value: "auto", label: t("Автомат") }, { value: "manual", label: t("Механіка") }]} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Привід")}</span>
            <Select
              value={value.wish.drive}
              onChange={(v) => wish("drive", v)}
              options={[any, { value: "fwd", label: t("Передній") }, { value: "rwd", label: t("Задній") }, { value: "awd", label: t("Повний") }]}
            />
          </label>
          <Field label={t("Бажаний термін")}>
            <input className="input w-full" type="date" value={value.wish.deadline} onChange={(e) => wish("deadline", e.target.value)} />
          </Field>
          <Field label={t("Які пошкодження допустимі")} className="sm:col-span-2">
            <input className="input w-full" value={value.wish.damage} onChange={(e) => wish("damage", e.target.value)} placeholder={t("Легкий передній удар, без затоплення й структурних")} />
          </Field>
          <Field label={t("Побажання")} className="sm:col-span-2">
            <input className="input w-full" value={value.wish.note} onChange={(e) => wish("note", e.target.value)} placeholder={t("Колір, комплектація, панорама…")} />
          </Field>
        </div>
      </fieldset>

      <Field label={t("Нотатка про клієнта")}>
        <textarea className="textarea w-full min-h-20 py-2.5" value={value.note} onChange={(e) => set("note", e.target.value)} placeholder={t("Як зручніше зв'язуватися, хто приймає рішення…")} />
      </Field>
    </div>
  );
}
