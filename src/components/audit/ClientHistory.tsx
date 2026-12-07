"use client";

import { History } from "lucide-react";
import { useState } from "react";
import { AuditFeed } from "@/components/audit/AuditFeed";
import { getAudit } from "@/lib/client/clients";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import type { AuditEntry } from "@/types/admin";
import { Loader } from "@/components/ui/Loader";

export function ClientHistory({ clientId }: { clientId: string }) {
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (!next || entries) return;
    try {
      setEntries((await getAudit({ client: clientId })).entries);
    } catch (e) {
      setError(userMessage(e));
    }
  };

  return (
    <section className="card overflow-hidden">
      <button type="button" onClick={() => void toggle()} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left">
        <span className="flex items-center gap-2 font-semibold">
          <History className="size-4 text-muted" /> {t("Історія змін клієнта")}
        </span>
        <span className="text-xs text-muted">{open ? t("Згорнути") : t("Хто, коли й що змінював")}</span>
      </button>
      {open && (
        <div className="border-t border-base-300">
          {error ? <p className="px-5 py-4 text-sm text-error">{error}</p> : entries ? <AuditFeed entries={entries} linkClients={false} /> : <Loader size="md" />}
        </div>
      )}
    </section>
  );
}
