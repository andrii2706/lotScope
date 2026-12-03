import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { INTERACTION_SQL, OPEN_STATUSES, STALE_DAYS } from "@/lib/shared/clients";
import { isLostReason } from "@/lib/shared/outcome";
import { isPeriod, periodRange } from "@/lib/shared/stats";
import { salesMembers } from "@/lib/shared/sales";
import { sourceRows } from "@/lib/shared/sources";
import type { Role } from "@/types/auth";
import type { DealRow, LostRow, SalesData } from "@/types/sales";
import type { TeamRef } from "@/types/team";

const CONTACT = INTERACTION_SQL;
const DEAL_AT = "coalesce((c.outcome->>'at')::timestamptz, (select min(e.happened_at) from client_events e where e.client_id = c.id and e.kind = 'status' and e.body = 'bought'), c.status_at)";
const LOST_AT = "coalesce((c.outcome->>'at')::timestamptz, c.status_at)";

async function handleGET(request: Request) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const params = new URL(request.url).searchParams;
  const preset = isPeriod(params.get("period")) ? (params.get("period") as SalesData["period"]["preset"]) : "30d";
  const range = periodRange(preset);
  const scope: SalesData["scope"] = user.role === "admin" || user.role === "superadmin" ? "company" : user.role === "lead" ? "team" : "self";
  const teamFilter = scope === "company" ? text(params.get("team"), 40) : "";
  const team = scope === "team" ? (user.teamId ?? "") : teamFilter || null;

  const people = await query<{ id: string; name: string; role: Role; team_name: string | null }>(
    `select u.id, u.name, u.role, t.name as team_name from users u left join teams t on t.id = u.team_id
      where u.company_id = $1 and u.role in ('admin', 'lead', 'manager', 'user') and ($2::text is null or u.team_id = $2 or u.id = $3) and ($4::boolean = false or u.id = $3)
        and (u.active or exists (select 1 from clients c where c.owner_id = u.id))
      order by u.name`,
    [user.companyId, team, user.id, scope === "self"],
  );
  const picked = text(params.get("user"), 40);
  const ids = picked && people.some((p) => p.id === picked) ? [picked] : people.map((p) => p.id);
  const span = [user.companyId, ids, range.from, range.to];

  const analyzed = await query<{ id: string; n: number }>(
    `select user_id as id, count(*)::int as n from reports where company_id = $1 and user_id = any($2) and created_at >= $3 and created_at < $4 and body->>'status' is null group by 1`,
    span,
  );
  const offered = await query<{ id: string; n: number }>(
    `select c.owner_id as id, count(*)::int as n from reports r join clients c on c.id = r.client_id
      where c.company_id = $1 and c.owner_id = any($2) and r.created_at >= $3 and r.created_at < $4 and r.body->>'status' is null group by 1`,
    span,
  );
  const open = await query<{ id: string; n: number }>(
    "select owner_id as id, count(*)::int as n from clients where company_id = $1 and owner_id = any($2) and status = any($3) group by 1",
    [user.companyId, ids, OPEN_STATUSES],
  );
  const stale = await query<{ id: string; n: number }>(
    `select c.owner_id as id, count(*)::int as n from clients c
      where c.company_id = $1 and c.owner_id = any($2) and c.status = any($3)
        and coalesce((select max(e.happened_at) from client_events e where e.client_id = c.id and e.kind in ${CONTACT}), '-infinity'::timestamptz) < now() - make_interval(days => $4)
      group by 1`,
    [user.companyId, ids, OPEN_STATUSES, STALE_DAYS],
  );
  const deals = await query<{ client_id: string; client_name: string; owner_id: string; owner_name: string | null; outcome: Record<string, unknown> | null; at: Date; created_at: Date; offered: number; last_title: string | null }>(
    `select * from (
       select c.id as client_id, c.name as client_name, c.owner_id, u.name as owner_name, c.outcome, ${DEAL_AT} as at, c.created_at,
              (select count(*)::int from reports r where r.client_id = c.id and r.body->>'status' is null) as offered,
              (select r.title from reports r where r.client_id = c.id order by r.created_at desc limit 1) as last_title
         from clients c left join users u on u.id = c.owner_id
        where c.company_id = $1 and c.owner_id = any($2) and c.status in ('bought', 'delivered')
     ) d where d.at >= $3 and d.at < $4 order by d.at desc`,
    span,
  );
  const lost = await query<{ client_id: string; client_name: string; owner_id: string; owner_name: string | null; outcome: Record<string, unknown> | null; at: Date; created_at: Date; offered: number; contacts: number }>(
    `select * from (
       select c.id as client_id, c.name as client_name, c.owner_id, u.name as owner_name, c.outcome, ${LOST_AT} as at, c.created_at,
              (select count(*)::int from reports r where r.client_id = c.id and r.body->>'status' is null) as offered,
              (select count(*)::int from client_events e where e.client_id = c.id and e.kind in ${CONTACT}) as contacts
         from clients c left join users u on u.id = c.owner_id
        where c.company_id = $1 and c.owner_id = any($2) and c.status = 'lost'
     ) d where d.at >= $3 and d.at < $4 order by d.at desc`,
    span,
  );

  const days = (a: Date, b: Date) => Math.max(0, Math.round((a.getTime() - b.getTime()) / 86_400_000));
  const dealRows: (DealRow & { ownerId: string })[] = deals.map((d) => {
    const o = d.outcome ?? {};
    const reportId = typeof o.reportId === "string" ? o.reportId : null;
    return {
      ownerId: d.owner_id,
      clientId: d.client_id,
      clientName: d.client_name,
      ownerName: d.owner_name ?? "",
      car: typeof o.car === "string" && o.car ? o.car : "",
      reportId,
      priceUsd: typeof o.priceUsd === "number" ? o.priceUsd : 0,
      at: d.at.toISOString(),
      days: days(d.at, d.created_at),
      offered: d.offered,
    };
  });
  const lostRows: (LostRow & { ownerId: string })[] = lost.map((d) => ({
    ownerId: d.owner_id,
    clientId: d.client_id,
    clientName: d.client_name,
    ownerName: d.owner_name ?? "",
    reason: isLostReason(d.outcome?.reason) ? d.outcome.reason : "other",
    note: typeof d.outcome?.note === "string" ? d.outcome.note : "",
    at: d.at.toISOString(),
    days: days(d.at, d.created_at),
    offered: d.offered,
    contacts: d.contacts,
  }));

  const count = (rows: { id: string; n: number }[]) => new Map(rows.map((r) => [r.id, r.n]));
  const members = salesMembers(
    people.filter((p) => ids.includes(p.id)).map((p) => ({ id: p.id, name: p.name, role: p.role, teamName: p.team_name })),
    { analyzed: count(analyzed), offered: count(offered), open: count(open), stale: count(stale) },
    dealRows,
    lostRows,
  );
  const fresh = await query<{ source: string; status: string; price: string | null }>(
    `select c.source, c.status, c.outcome->>'priceUsd' as price from clients c
      where c.company_id = $1 and c.owner_id = any($2) and c.created_at >= $3 and c.created_at < $4`,
    span,
  );
  const sources = sourceRows(fresh.map((r) => ({ source: r.source, status: r.status, priceUsd: Number(r.price) || 0 })));
  const teams = scope === "company" ? await query<TeamRef>("select id, name from teams where company_id = $1 order by name", [user.companyId]) : [];

  const data: SalesData = {
    scope,
    period: { preset, from: range.from, to: range.to },
    members,
    deals: dealRows.map(({ ownerId: _o, ...r }) => (void _o, r)),
    lost: lostRows.map(({ ownerId: _o, ...r }) => (void _o, r)),
    teams,
    people: people.map((p) => ({ id: p.id, name: p.name })),
    sources,
  };
  return Response.json(data);
}

export const GET = route(handleGET);
