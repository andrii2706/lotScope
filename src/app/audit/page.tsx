"use client";

import { Download, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { AuditFeed } from "@/components/audit/AuditFeed";
import { Button, Notice, PageHeader, Segmented, Select } from "@/components/ui";
import { auditQuery, getAudit } from "@/lib/client/clients";
import { AUDIT_GROUPS, AUDIT_GROUP_LABEL } from "@/lib/shared/auditLabels";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import type { AuditEntry, AuditPage } from "@/types/admin";

type Period = "7d" | "30d" | "90d" | "365d" | "all";

export default function AuditPageView() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [person, setPerson] = useState("");
  const [group, setGroup] = useState("");
  const [period, setPeriod] = useState<Period>("30d");
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [meta, setMeta] = useState<Pick<AuditPage, "people" | "scope" | "next"> | null>(null);
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);

  const filters = { q: query, user: person, group, period: period === "all" ? "" : period };

  useEffect(() => {
    const id = setTimeout(() => setQuery(q.trim()), 350);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    let alive = true;
    getAudit({ q: query, user: person, group, period: period === "all" ? "" : period })
      .then((d) => {
        if (!alive) return;
        setEntries(d.entries);
        setMeta({ people: d.people, scope: d.scope, next: d.next });
        setError("");
      })
      .catch((e: unknown) => alive && setError(userMessage(e)));
    return () => {
      alive = false;
    };
  }, [query, person, group, period]);

  async function loadMore() {
    if (!meta?.next) return;
    setMore(true);
    try {
      const d = await getAudit({ ...filters, before: meta.next });
      setEntries((prev) => [...(prev ?? []), ...d.entries]);
      setMeta((m) => (m ? { ...m, next: d.next } : m));
    } catch (e) {
      setError(userMessage(e));
    }
    setMore(false);
  }

  return (
    <div>
      <PageHeader
        title={t("Журнал дій")}
        description={
          meta?.scope === "team"
            ? t("Усе, що робили люди вашої команди: входи, аналізи, звіти, клієнти. Для змін у клієнтах видно, що саме було й що стало.")
            : t("Усе, що робили люди в компанії: входи, аналізи, звіти, клієнти, налаштування. Для змін у клієнтах видно, що саме було й що стало.")
        }
        action={
          <a href={`/api/audit?${auditQuery(filters)}&format=csv`} className="btn border-base-300 bg-base-100 font-semibold">
            <Download className="size-4" /> {t("Експорт CSV")}
          </a>
        }
      />

      <section className="card mb-5 p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <label className="relative block">
            <span className="mb-1.5 block text-[13px] font-medium">{t("Пошук")}</span>
            <Search className="pointer-events-none absolute bottom-3 left-3.5 z-10 size-4 text-faint" />
            <input className="input w-full !pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Клієнт, телефон, людина, дія або текст зміни")} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium">{t("Розділ")}</span>
            <Select value={group} onChange={setGroup} options={[{ value: "", label: t("Усі дії") }, ...AUDIT_GROUPS.map((g) => ({ value: g, label: AUDIT_GROUP_LABEL[g] }))]} />
          </label>
          {meta?.scope !== "all" && (
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium">{t("Хто")}</span>
              <Select value={person} onChange={setPerson} options={[{ value: "", label: t("Усі люди") }, ...(meta?.people ?? []).map((p) => ({ value: p.id, label: p.name }))]} />
            </label>
          )}
        </div>
        <Segmented<Period>
          className="mt-3 max-w-xl"
          label={t("Період")}
          value={period}
          onChange={setPeriod}
          options={[
            { value: "7d", label: t("7 днів") },
            { value: "30d", label: t("30 днів") },
            { value: "90d", label: t("90 днів") },
            { value: "365d", label: t("Рік") },
            { value: "all", label: t("Усе") },
          ]}
        />
      </section>

      {error && (
        <div className="mb-5">
          <Notice tone="bad" title={t("Не вдалося завантажити")}>
            {error}
          </Notice>
        </div>
      )}

      <section className="card overflow-hidden">
        {entries ? <AuditFeed entries={entries} showCompany={meta?.scope === "all"} /> : <div className="skeleton h-64 rounded-none" aria-busy="true" />}
      </section>

      {meta?.next && (
        <div className="mt-4 text-center">
          <Button variant="secondary" onClick={() => void loadMore()} disabled={more}>
            {more && <span className="loading loading-spinner loading-xs" />} {t("Показати ще")}
          </Button>
        </div>
      )}
    </div>
  );
}
