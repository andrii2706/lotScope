import { query } from "./db.ts";
import type { AuditActor } from "@/types/auth";
import type { AuditChange } from "@/types/admin";

export interface AuditExtra {
  entity?: string;
  entityId?: string | null;
  changes?: AuditChange[];
}

export async function audit(actor: AuditActor | null, action: string, target = "", detail = "", companyId?: string | null, extra: AuditExtra = {}) {
  try {
    await query(
      "insert into audit_log (company_id, user_id, actor, role, action, target, detail, entity, entity_id, changes) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)",
      [
        companyId === undefined ? (actor?.companyId ?? null) : companyId,
        actor?.id ?? null,
        actor?.name ?? "",
        actor?.role ?? "",
        action,
        target.slice(0, 200),
        detail.slice(0, 500),
        extra.entity ?? "",
        extra.entityId ?? null,
        extra.changes?.length ? JSON.stringify(extra.changes.slice(0, 40)) : null,
      ],
    );
  } catch (e) {
    console.error("Audit", e instanceof Error ? e.message : e);
  }
}

export const clientAudit = (clientId: string, changes?: AuditChange[]): AuditExtra => ({ entity: "client", entityId: clientId, changes });
