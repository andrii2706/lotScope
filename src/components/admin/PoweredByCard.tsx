"use client";

import { Check } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui";
import { api } from "@/lib/client/api";
import { userMessage } from "@/lib/shared/errors";
import { normalizeRefCode, poweredByLink } from "@/lib/shared/refCode";
import { t } from "@/lib/shared/i18n";

const noSubscribe = () => () => {};
const browserOrigin = () => window.location.origin;
const serverOrigin = () => "";

export function PoweredByCard({ companyId, refCode, poweredBy, onChange }: { companyId: string; refCode: string; poweredBy: boolean; onChange: () => void }) {
  const origin = useSyncExternalStore(noSubscribe, browserOrigin, serverOrigin);
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const code = draft ?? refCode;
  const valid = normalizeRefCode(code);
  const changed = valid !== null && valid !== refCode;

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      await api(`/api/admin/company/${companyId}`, { body });
      return true;
    } catch (e) {
      setError(userMessage(e, t("Не вдалося.")));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveCode() {
    if (!valid) return setError(t("Код: від 3 до 32 латинських літер, цифр або дефісів, без дефіса на початку й у кінці."));
    if (await send({ action: "refCode", code: valid })) {
      setDraft(null);
      setSaved(true);
      onChange();
    }
  }

  return (
    <section className="card mb-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          <h2 className="text-lg font-semibold">{t("Бейдж «Зроблено в LotScope»")}</h2>
          <p className="mt-1 text-sm text-muted">
            {t("Рядок унизу PDF, друкованого звіту й публічного посилання на звіт. Посилання в ньому містить код компанії, щоб бачити, хто прийшов через її звіти.")}
          </p>
        </div>
        <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
          <input
            type="checkbox"
            className="toggle toggle-primary"
            checked={poweredBy}
            disabled={busy}
            onChange={async (e) => {
              if (await send({ action: "poweredBy", value: e.target.checked })) onChange();
            }}
          />
          {poweredBy ? t("Показується") : t("Вимкнено")}
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="w-72 max-w-full">
          <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Код компанії в посиланні")}</span>
          <input
            className="input w-full font-mono"
            autoComplete="off"
            spellCheck={false}
            maxLength={32}
            value={code}
            aria-invalid={!valid}
            onChange={(e) => {
              setDraft(e.target.value);
              setSaved(false);
            }}
          />
        </label>
        <Button variant="secondary" disabled={busy || !changed} onClick={saveCode}>
          {busy ? <span className="loading loading-ring loading-sm" /> : <Check className="size-4" />} {t("Зберегти код")}
        </Button>
        {saved && <span className="pb-2.5 text-sm font-semibold text-good">{t("Код збережено")}</span>}
      </div>
      {!valid && <p className="mt-2 text-xs text-bad">{t("Код: від 3 до 32 латинських літер, цифр або дефісів, без дефіса на початку й у кінці.")}</p>}
      {origin && valid && (
        <p className="mt-3 break-all text-xs text-muted">
          {t("Посилання:")} <span className="font-mono text-ink">{poweredByLink(origin, valid)}</span>
        </p>
      )}
      {error && <p className="mt-3 rounded-xl bg-bad-bg px-4 py-3 text-sm font-semibold text-bad">{error}</p>}
    </section>
  );
}
