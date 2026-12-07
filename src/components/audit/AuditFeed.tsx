"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { ACTION_LABEL, auditGroupOf, type AuditGroup } from "@/lib/shared/auditLabels";
import { changeValue, fieldLabel } from "@/lib/shared/clientDiff";
import { fmtDateTime, t } from "@/lib/shared/i18n";
import { ROLE_LABEL } from "@/lib/shared/roles";
import type { AuditEntry } from "@/types/admin";
import type { Role } from "@/types/auth";

const GROUP_BADGE: Record<AuditGroup, string> = {
  clients: "border-info/30 bg-info/15 text-info",
  reports: "border-primary/30 bg-primary/15 text-accent-text",
  team: "border-warning/30 bg-warning/15 text-warning",
  access: "border-base-content/15 bg-base-content/10 text-base-content",
  settings: "border-secondary/40 bg-secondary/15 text-base-content",
};

const when = (v: string) => fmtDateTime(v, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

function Changes({ entry }: { entry: AuditEntry }) {
  const list = entry.changes ?? [];
  if (!list.length) return null;
  return (
    <details className="group mt-2 rounded-box border border-base-300 bg-base-100">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-xs font-semibold text-accent-text">
        <ChevronDown className="size-3.5 transition group-open:rotate-180" />
        {t("Що змінилось · {v0}", { v0: list.length })}
      </summary>
      <div className="overflow-x-auto border-t border-base-300">
        <table className="table table-sm">
          <thead>
            <tr>
              <th>{t("Поле")}</th>
              <th>{t("Було")}</th>
              <th>{t("Стало")}</th>
            </tr>
          </thead>
          <tbody>
            {list.map((c, i) => (
              <tr key={`${c.field}-${i}`}>
                <td className="whitespace-nowrap font-medium">{fieldLabel(c.field)}</td>
                <td className="max-w-72 whitespace-pre-wrap break-words text-muted">{c.from ? <span className="line-through decoration-error/60">{changeValue(c.field, c.from)}</span> : "—"}</td>
                <td className="max-w-72 whitespace-pre-wrap break-words font-semibold">{changeValue(c.field, c.to)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function AuditFeed({ entries, showCompany = false, linkClients = true }: { entries: AuditEntry[]; showCompany?: boolean; linkClients?: boolean }) {
  if (!entries.length) return <p className="px-5 py-8 text-center text-sm text-muted">{t("За цими фільтрами дій немає.")}</p>;
  return (
    <ul className="list">
      {entries.map((e) => {
        const group = auditGroupOf(e.action);
        const deleted = e.action === "client_delete";
        return (
          <li key={e.id} className="list-row block rounded-none border-b border-base-300 px-4 py-3.5 last:border-b-0 sm:px-5">
            <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
              <span className="w-32 shrink-0 pt-0.5 text-xs tabular-nums text-muted">{when(e.created_at)}</span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <span className={`badge badge-sm border font-semibold ${GROUP_BADGE[group]}`}>{ACTION_LABEL[e.action] ?? e.action}</span>
                  {e.target &&
                    (linkClients && e.entity === "client" && e.entity_id && !deleted ? (
                      <Link href={`/clients/${e.entity_id}`} className="link link-hover font-semibold">
                        {e.target}
                      </Link>
                    ) : (
                      <span className="font-semibold">{e.target}</span>
                    ))}
                  {e.detail && <span className="text-muted">· {t(e.detail)}</span>}
                </p>
                <Changes entry={e} />
              </div>
              <span className="text-right text-xs text-muted">
                <span className="block font-semibold text-base-content">{e.actor || t("система")}</span>
                {e.role ? (ROLE_LABEL[e.role as Role] ?? e.role) : ""}
                {showCompany && e.company_name ? ` · ${e.company_name}` : ""}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
