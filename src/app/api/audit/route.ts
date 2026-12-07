import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { ACTION_LABEL, actionsMatching, auditGroupOf, isAuditGroup } from "@/lib/shared/auditLabels";
import { changeValue, fieldLabel } from "@/lib/shared/clientDiff";
import { t, withLang } from "@/lib/shared/i18n";
import { ROLE_LABEL } from "@/lib/shared/roles";
import { toCsv } from "@/lib/shared/stats";
import type { AuditChange, AuditEntry, AuditPage } from "@/types/admin";
import type { Role } from "@/types/auth";

const PAGE = 50;
const CSV_MAX = 5000;
const DAYS: Record<string, number> = { "7d": 7, "30d": 30, "90d": 90, "365d": 365 };

interface Row {
  id: string;
  actor: string;
  role: string;
  action: string;
  target: string;
  detail: string;
  created_at: Date;
  company_name: string | null;
  entity: string;
  entity_id: string | null;
  changes: AuditChange[] | null;
  user_id: string | null;
}

async function handleGET(request: Request) {
  const user = await requireUser("audit");
  if (user instanceof Response) return user;
  const p = new URL(request.url).searchParams;
  const scope: AuditPage["scope"] = user.role === "superadmin" ? "all" : user.role === "lead" ? "team" : "company";
  const people =
    scope === "all"
      ? []
      : await query<{ id: string; name: string }>(
          "select id, name from users where company_id = $1 and ($2::text is null or team_id = $2 or id = $3) order by name",
          [user.companyId, scope === "team" ? (user.teamId ?? "") : null, user.id],
        );

  const where: string[] = [];
  const values: unknown[] = [];
  const add = (sql: string, ...v: unknown[]) => {
    const start = values.length;
    values.push(...v);
    where.push(sql.replace(/\$(\d+)/g, (_, n) => `$${start + Number(n)}`));
  };
  if (scope !== "all") add("a.company_id = $1", user.companyId);
  if (scope === "team") add("a.user_id = any($1)", people.map((x) => x.id));
  const person = text(p.get("user"), 40);
  if (person) add("a.user_id = $1", person);
  const group = p.get("group");
  if (isAuditGroup(group)) {
    const actions = Object.keys(ACTION_LABEL).filter((a) => auditGroupOf(a) === group);
    add("a.action = any($1)", actions);
  }
  const client = text(p.get("client"), 40);
  if (client) add("a.entity = 'client' and a.entity_id = $1", client);
  const days = DAYS[p.get("period") ?? ""];
  if (days) add("a.created_at >= now() - make_interval(days => $1)", days);
  const q = text(p.get("q"), 80);
  if (q) add("(a.actor ilike $1 or a.target ilike $1 or a.detail ilike $1 or a.changes::text ilike $1 or a.action = any($2))", `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`, withLang("uk", () => actionsMatching(q)));
  const before = Number.parseInt(p.get("before") ?? "", 10);
  if (Number.isFinite(before) && before > 0) add("a.id < $1", before);

  const csv = p.get("format") === "csv";
  const limit = csv ? CSV_MAX : PAGE + 1;
  const rows = await query<Row>(
    `select a.id::text, a.actor, a.role, a.action, a.target, a.detail, a.created_at, c.name as company_name, a.entity, a.entity_id, a.changes, a.user_id
       from audit_log a left join companies c on c.id = a.company_id
      ${where.length ? `where ${where.join(" and ")}` : ""}
      order by a.id desc limit ${limit}`,
    values,
  );

  if (csv) {
    const lines = withLang(user.market === "pl" ? "pl" : "uk", () =>
      rows.map((r) => [
        r.created_at.toISOString(),
        r.actor,
        ROLE_LABEL[r.role as Role] ?? r.role,
        ACTION_LABEL[r.action] ?? r.action,
        r.target,
        r.detail,
        (r.changes ?? []).map((c) => `${fieldLabel(c.field)}: ${changeValue(c.field, c.from)} → ${changeValue(c.field, c.to)}`).join("; "),
      ]),
    );
    const head = withLang(user.market === "pl" ? "pl" : "uk", () => [[t("Коли"), t("Хто"), t("Роль"), t("Дія"), t("Об'єкт"), t("Деталі"), t("Зміни")]]);
    return new Response(`﻿${toCsv([...head, ...lines])}`, {
      headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="lotscope-log.csv"' },
    });
  }

  const page = rows.slice(0, PAGE);
  const entries: AuditEntry[] = page.map((r) => ({
    id: r.id,
    actor: r.actor,
    role: r.role,
    action: r.action,
    target: r.target,
    detail: r.detail,
    created_at: r.created_at.toISOString(),
    company_name: scope === "all" ? r.company_name : null,
    entity: r.entity,
    entity_id: r.entity_id,
    changes: r.changes,
    user_id: r.user_id,
  }));
  const data: AuditPage = { entries, next: rows.length > PAGE ? page[page.length - 1].id : null, people, scope };
  return Response.json(data);
}

export const GET = route(handleGET);
