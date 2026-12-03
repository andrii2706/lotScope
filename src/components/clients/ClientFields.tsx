"use client";

import { Combobox, Field, NumberInput, Select } from "@/components/ui";
import { t } from "@/lib/shared/i18n";
import type { ClientInput, ClientOwnerOption, ClientWish } from "@/types/clients";

const SOURCES = () => ["Instagram", "Facebook", t("Сайт"), t("Рекомендація"), "OLX", t("Повторний клієнт"), t("Дзвінок")];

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
          <Field label={t("Звідки прийшов")}>
            <Combobox minChars={0} options={SOURCES()} value={value.source} onChange={(v) => set("source", v)} placeholder="Instagram" />
          </Field>
          {canAssign && owners.length > 1 && (
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Відповідальний менеджер")}</span>
              <Select value={value.ownerId ?? ""} onChange={(v) => set("ownerId", v)} options={owners.map((o) => ({ value: o.id, label: o.name }))} />
            </label>
          )}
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
