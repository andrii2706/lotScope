"use client";

import Link from "next/link";
import { UserRound, X } from "lucide-react";
import { useState } from "react";
import { Select } from "@/components/ui";
import { linkReport, listClients } from "@/lib/client/clients";
import { updateReport } from "@/lib/client/store";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import type { ClientSummary } from "@/types/clients";
import type { Report } from "@/types/report";

export function ReportClient({ report }: { report: Report }) {
  const [clients, setClients] = useState<ClientSummary[] | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  async function pick(id: string) {
    setError("");
    try {
      const r = await linkReport(report.id, id || null);
      updateReport(report.id, { clientId: r.clientId, clientName: r.clientName });
      setOpen(false);
    } catch (e) {
      setError(userMessage(e));
    }
  }

  async function start() {
    setOpen(true);
    try {
      setClients((await listClients()).clients);
    } catch (e) {
      setError(userMessage(e));
      setClients([]);
    }
  }

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[13px]">
      {report.clientId && !open ? (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-panel2 py-0.5 pl-2.5 pr-1">
          <UserRound className="size-3.5 text-muted" />
          <span className="text-muted">{t("Для клієнта")}:</span>
          <Link href={`/clients/${report.clientId}`} className="font-semibold hover:underline">
            {report.clientName ?? t("Клієнт")}
          </Link>
          <button type="button" onClick={() => void start()} className="rounded-full px-2 py-0.5 text-xs font-semibold text-accent-text hover:bg-line">
            {t("Змінити")}
          </button>
        </span>
      ) : !open ? (
        <button type="button" onClick={() => void start()} className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-line2 px-2.5 py-0.5 font-semibold text-muted hover:text-ink">
          <UserRound className="size-3.5" /> {t("Прив'язати до клієнта")}
        </button>
      ) : (
        <span className="flex w-full max-w-md items-center gap-2">
          <span className="min-w-0 flex-1">
            <Select
              size="sm"
              value={report.clientId ?? ""}
              onChange={(v) => void pick(v)}
              placeholder={clients ? t("Оберіть клієнта") : t("Завантажую…")}
              options={[{ value: "", label: t("Без клієнта") }, ...(clients ?? []).map((c) => ({ value: c.id, label: c.name }))]}
            />
          </span>
          <button type="button" aria-label={t("Закрити")} onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-muted hover:bg-panel2">
            <X className="size-4" />
          </button>
        </span>
      )}
      {error && <span className="w-full text-sm font-bold text-bad">{error}</span>}
    </div>
  );
}
