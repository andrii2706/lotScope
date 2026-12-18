"use client";

import { Check, Pencil, Plus, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Field, Loader, Notice, Select, confirmDialog } from "@/components/ui";
import { SHOP_PRICE_LABEL, SHOP_SPEC_LABEL } from "@/config/shops";
import { loadShops, removeShop, saveShop } from "@/lib/client/shops";
import { userMessage } from "@/lib/shared/errors";
import { fmtInt, fmtNum, t } from "@/lib/shared/i18n";
import { SHOP_PRICE_LEVELS, SHOP_SPECS } from "@/lib/shared/shops";
import type { RepairShop, RepairShopInput, ShopPriceLevel } from "@/types/shops";

const EMPTY: RepairShopInput = { name: "", city: "", phone: "", contact: "", email: "", specs: [], rate: null, priceLevel: "mid", rating: 0, note: "", active: true };

export function ShopsSettings({ currency }: { currency: string }) {
  const [shops, setShops] = useState<RepairShop[] | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<{ id: string | null; draft: RepairShopInput } | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    loadShops()
      .then((list) => alive && setShops(list))
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, [version]);

  if (error && !shops) return <Notice tone="bad">{error}</Notice>;
  if (!shops) return <Loader size="sm" />;

  const open = (shop: RepairShop | null) => {
    setError("");
    setEditing(shop ? { id: shop.id, draft: { ...shop } } : { id: null, draft: { ...EMPTY } });
  };

  return (
    <div className="space-y-4">
      {shops.length === 0 ? (
        <p className="text-sm text-muted">{t("Ще немає жодного СТО. Додайте СТО, з якими працює компанія, і звіт радитиме ті, що підходять до пошкоджень.")}</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {shops.map((s) => (
            <li key={s.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="font-semibold">
                  {s.name}
                  {!s.active && <span className="badge badge-sm ml-2 bg-base-content/10 font-semibold text-base-content">{t("вимкнено")}</span>}
                </p>
                <p className="text-[13px] text-muted">{[s.city, s.phone].filter(Boolean).join(" · ") || "—"}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {s.specs.map((sp) => (
                    <span key={sp} className="badge badge-sm bg-base-content/10 font-semibold text-base-content">{SHOP_SPEC_LABEL[sp]}</span>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-4 text-[13px]">
                <span className="text-muted">{s.rate ? t("{v0} {v1} / год", { v0: fmtNum(s.rate), v1: currency }) : t("ставка компанії")}</span>
                <span className="text-muted">{t("ціни: {v0}", { v0: SHOP_PRICE_LABEL[s.priceLevel] })}</span>
                {s.rating > 0 && (
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Star aria-hidden className="size-3.5 fill-current text-warn" />
                    {t("{v0} з 5", { v0: s.rating })}
                  </span>
                )}
                <span className="text-muted">{t("відповідей: {v0}", { v0: fmtInt(s.quotes) })}</span>
                <Button variant="ghost" className="btn-sm" onClick={() => open(s)} aria-label={t("Змінити {v0}", { v0: s.name })}>
                  <Pencil /> {t("Змінити")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing ? (
        <ShopForm
          key={editing.id ?? "new"}
          id={editing.id}
          initial={editing.draft}
          currency={currency}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setVersion((v) => v + 1);
          }}
        />
      ) : (
        <Button variant="secondary" onClick={() => open(null)}>
          <Plus /> {t("Додати СТО")}
        </Button>
      )}
      <p className="text-[13px] text-muted">{t("Вимкнене СТО не радиться у звітах, а його відповіді в старих звітах залишаються.")}</p>
    </div>
  );
}

function ShopForm({ id, initial, currency, onClose, onSaved }: { id: string | null; initial: RepairShopInput; currency: string; onClose: () => void; onSaved: () => void }) {
  const [d, setD] = useState<RepairShopInput>(initial);
  const [rate, setRate] = useState(initial.rate == null ? "" : String(initial.rate));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof RepairShopInput>(key: K, value: RepairShopInput[K]) => setD((prev) => ({ ...prev, [key]: value }));
  const toggle = (spec: RepairShopInput["specs"][number]) => set("specs", d.specs.includes(spec) ? d.specs.filter((s) => s !== spec) : [...d.specs, spec]);

  const save = async () => {
    if (!d.name.trim()) {
      setError(t("Вкажіть назву СТО."));
      return;
    }
    const num = Number(rate.replace(",", "."));
    if (rate.trim() && !(Number.isFinite(num) && num > 0)) {
      setError(t("Ставка має бути числом більше нуля, або залиште поле порожнім."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await saveShop(id, { ...d, rate: rate.trim() ? num : null });
      onSaved();
    } catch (e) {
      setError(userMessage(e));
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!id) return;
    const ok = await confirmDialog({ title: t("Видалити СТО?"), message: t("«{v0}» зникне зі списку. Відповіді СТО в старих звітах залишаться.", { v0: d.name }), confirmLabel: t("Видалити"), tone: "danger" });
    if (!ok) return;
    setBusy(true);
    try {
      await removeShop(id);
      onSaved();
    } catch (e) {
      setError(userMessage(e));
      setBusy(false);
    }
  };

  const input = (key: "name" | "city" | "phone" | "contact" | "email" | "note", label: string, className = "") => (
    <Field label={label} className={className}>
      <input className="input w-full" value={d[key]} onChange={(e) => set(key, e.target.value)} />
    </Field>
  );

  return (
    <form
      noValidate
      className="space-y-4 rounded-xl border border-line bg-panel2 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <p className="font-semibold">{id ? d.name || t("СТО") : t("Нове СТО")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {input("name", t("Назва"), "sm:col-span-2")}
        {input("city", t("Місто"))}
        {input("phone", t("Телефон"))}
        {input("contact", t("Контактна особа"))}
        {input("email", t("Email для посилань"))}
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-medium">{t("Спеціалізації")}</p>
        <div role="group" aria-label={t("Спеціалізації")} className="flex flex-wrap gap-1.5">
          {SHOP_SPECS.map((sp) => {
            const on = d.specs.includes(sp);
            return (
              <button key={sp} type="button" aria-pressed={on} onClick={() => toggle(sp)} className={`btn btn-sm rounded-full ${on ? "btn-primary" : "border-base-300 bg-base-100"}`}>
                {on && <Check />}
                {SHOP_SPEC_LABEL[sp]}
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t("Ставка, {v0} / год", { v0: currency })} hint={t("Порожньо — ставка компанії")}>
          <input className="input w-full" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
        </Field>
        <Field label={t("Рівень цін")}>
          <Select<ShopPriceLevel> value={d.priceLevel} onChange={(v) => set("priceLevel", v)} options={SHOP_PRICE_LEVELS.map((p) => ({ value: p, label: SHOP_PRICE_LABEL[p] }))} />
        </Field>
        <Field label={t("Оцінка компанії")}>
          <Select<string>
            value={String(d.rating)}
            onChange={(v) => set("rating", Number(v))}
            options={[0, 1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: n === 0 ? t("без оцінки") : t("{v0} з 5", { v0: n }) }))}
          />
        </Field>
      </div>
      {input("note", t("Нотатка для своїх"))}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="checkbox checkbox-sm" checked={d.active} onChange={(e) => set("active", e.target.checked)} />
        {t("Радити у звітах")}
      </label>
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="flex flex-wrap justify-end gap-2">
        {id && (
          <Button variant="danger" onClick={() => void remove()} disabled={busy}>
            {t("Видалити")}
          </Button>
        )}
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          {t("Скасувати")}
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && <span className="loading loading-ring loading-sm" />}
          {t("Зберегти")}
        </Button>
      </div>
      <p className="text-[13px] text-muted">{t("Ставка за годину перераховує ремонт ШІ для цього СТО у звіті. Без ставки береться ставка компанії.")}</p>
    </form>
  );
}
