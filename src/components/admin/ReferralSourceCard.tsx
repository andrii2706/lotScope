"use client";

import { useState } from "react";
import { Button, Notice, Select, toast } from "@/components/ui";
import { api } from "@/lib/client/api";
import { userMessage } from "@/lib/shared/errors";
import { fmtDate, t } from "@/lib/shared/i18n";
import type { CompanyReferral } from "@/types/admin";

export function ReferralSourceCard({ companyId, data, onChange }: { companyId: string; data: CompanyReferral; onChange: () => void }) {
  const [source, setSource] = useState(data.source);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    setError("");
    try {
      await api(`/api/admin/company/${companyId}`, { body: { action: "referral", value: source } });
      toast({ tone: "good", title: t("Збережено.") });
      onChange();
    } catch (e) {
      setError(userMessage(e));
    }
    setBusy(false);
  }

  return (
    <section className="card mb-5 p-5 sm:p-6" aria-labelledby="company-referral">
      <h2 id="company-referral" className="font-display text-lg font-extrabold">
        {t("Звідки прийшла")}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {data.source
          ? t("Залучена {v0}. Знижка на перший місяць: {v1}. Подарунок тій, що запросила: {v2}.", {
              v0: data.at ? fmtDate(data.at) : "—",
              v1: data.discountUsed ? t("використано") : t("ще не використано"),
              v2: data.bonus === "auto" ? t("нараховано") : data.bonus === "manual" ? t("треба нарахувати вручну") : t("ще ні"),
            })
          : t("Компанія прийшла сама: без знижки й комісії.")}
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div className="min-w-64 flex-1">
          <Select label={t("Звідки прийшла")} value={source} onChange={setSource} options={[{ value: "", label: t("Сама") }, ...data.options]} />
        </div>
        <Button onClick={save} disabled={busy || source === data.source}>
          {t("Зберегти")}
        </Button>
      </div>
      <p className="mt-2 text-[13px] text-muted">{t("Зміна джерела починає новий строк для комісії і знижки.")}</p>
      {error && (
        <div className="mt-3">
          <Notice tone="bad">{error}</Notice>
        </div>
      )}
    </section>
  );
}
