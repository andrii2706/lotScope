"use client";

import { Field, NumberInput, Select } from "@/components/ui";
import { t } from "@/lib/shared/i18n";
import { HEAVY_DAMAGES, TITLE_GROUPS } from "@/lib/shared/search";
import type { DriveType, GearType, SearchFilters, TitleGroup } from "@/types/auction";
import type { FuelType } from "@/types/report";

const TITLE_LABEL: Record<TitleGroup, string> = { clean: "Clean", salvage: "Salvage", rebuilt: "Rebuilt", parts: "Parts / Junk" };

function Chips<T extends string>({ label, all, value, onChange, text, tone = "on" }: { label: string; all: readonly T[]; value: T[]; onChange: (v: T[]) => void; text: (v: T) => string; tone?: "on" | "off" }) {
  return (
    <div>
      <span className="mb-1.5 block text-[13px] font-medium">{label}</span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
        {all.map((v) => {
          const on = value.includes(v);
          return (
            <button
              key={v}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((x) => x !== v) : [...value, v])}
              className={`btn btn-sm rounded-full ${on ? (tone === "off" ? "btn-error btn-soft" : "btn-primary") : "border-dashed border-base-300 bg-base-100 font-medium text-muted"}`}
            >
              {tone === "off" && on ? "− " : ""}
              {text(v)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MoreFilters({ filters, set }: { filters: SearchFilters; set: <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => void }) {
  const fuel: Record<FuelType, string> = { petrol: t("Бензин"), diesel: t("Дизель"), hybrid: t("Гібрид"), electric: t("Електро") };
  const drive: Record<DriveType, string> = { fwd: t("Передній"), rwd: t("Задній"), awd: t("Повний") };
  return (
    <div className="mt-4 grid gap-x-6 gap-y-4 border-t border-base-300 pt-4 md:grid-cols-2 xl:grid-cols-3">
      <Field label={t("Пробіг від")}>
        <NumberInput value={filters.minMiles} onChange={(v) => set("minMiles", v)} suffix="mi" placeholder="10000" />
      </Field>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-medium">{t("Торги")}</span>
        <Select<string>
          value={String(filters.withinDays)}
          onChange={(v) => set("withinDays", Number(v))}
          options={[
            { value: "0", label: t("Будь-коли") },
            { value: "1", label: t("Протягом доби") },
            { value: "3", label: t("У найближчі 3 дні") },
            { value: "7", label: t("У найближчий тиждень") },
            { value: "14", label: t("У найближчі 2 тижні") },
          ]}
        />
      </label>
      <Field label={t("Локація")} hint={t("Штат, місто або майданчик, наприклад TX чи Houston")}>
        <input className="input w-full" value={filters.location} onChange={(e) => set("location", e.target.value)} placeholder="TX" />
      </Field>
      <Chips label={t("Документ")} all={TITLE_GROUPS} value={filters.titles} onChange={(v) => set("titles", v)} text={(v) => TITLE_LABEL[v]} />
      <Chips<FuelType> label={t("Пальне")} all={["petrol", "diesel", "hybrid", "electric"]} value={filters.fuels} onChange={(v) => set("fuels", v)} text={(v) => fuel[v]} />
      <Chips<DriveType> label={t("Привід")} all={["fwd", "rwd", "awd"]} value={filters.drives} onChange={(v) => set("drives", v)} text={(v) => drive[v]} />
      <div>
        <span className="mb-1.5 block text-[13px] font-medium">{t("Коробка")}</span>
        <div role="radiogroup" aria-label={t("Коробка")} className="join">
          {(["", "auto", "manual"] as (GearType | "")[]).map((g) => (
            <button
              key={g || "any"}
              type="button"
              role="radio"
              aria-checked={filters.transmission === g}
              onClick={() => set("transmission", g)}
              className={`btn join-item btn-sm ${filters.transmission === g ? "btn-primary" : "border-base-300 bg-base-100 font-medium"}`}
            >
              {g === "auto" ? t("Автомат") : g === "manual" ? t("Механіка") : t("Будь-яка")}
            </button>
          ))}
        </div>
      </div>
      <Chips label={t("Без таких пошкоджень")} all={HEAVY_DAMAGES} value={filters.excludeDamages} onChange={(v) => set("excludeDamages", v)} text={(v) => v} tone="off" />
      <div className="flex flex-col gap-2.5">
        <span className="text-[13px] font-medium">{t("Умови лота")}</span>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="checkbox checkbox-sm checkbox-primary" checked={filters.buyNowOnly} onChange={(e) => set("buyNowOnly", e.target.checked)} />
          {t("Лише з «Купити зараз»")}
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="checkbox checkbox-sm checkbox-primary" checked={filters.keysOnly} onChange={(e) => set("keysOnly", e.target.checked)} />
          {t("Лише з ключами")}
        </label>
      </div>
      <p className="text-xs text-muted md:col-span-2 xl:col-span-3">{t("Пальне, привід, коробку й ключі аукціон вказує не для кожного лота: лоти без цих даних залишаються в списку.")}</p>
    </div>
  );
}
