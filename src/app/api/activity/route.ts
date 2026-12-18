import { requireUser } from "@/lib/server/auth";
import { REVIEW_STALE_HOURS } from "@/lib/shared/review";
import { query } from "@/lib/server/db";
import { text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { goalProgress } from "@/lib/server/goals";
import { tzOf } from "@/lib/server/reminders";
import { AUDIT_METRIC, bucketKeys, emptyMetrics, isPeriod, periodRange } from "@/lib/shared/stats";
import { CLIENT_STATUSES, INTERACTION_SQL, OPEN_STATUSES, STALE_DAYS } from "@/lib/shared/clients";
import type { ActivityData, MemberStats, MetricKey, TeamRef } from "@/types/team";
import type { ClientStatus } from "@/types/clients";
import type { Role } from "@/types/auth";

const ACTIONS = Object.values(AUDIT_METRIC) as string[];
const METRIC_OF = Object.fromEntries(Object.entries(AUDIT_METRIC).map(([k, v]) => [v, k])) as Record<string, MetricKey>;

async function handleGET(request: Request) {
  const user = await requireUser("activity");
  if (user instanceof Response) return user;
  const params = new URL(request.url).searchParams;
  const preset = isPeriod(params.get("period")) ? (params.get("period") as ActivityData["period"]["preset"]) : "30d";
  const range = periodRange(preset);
  const scope: ActivityData["scope"] = user.role === "admin" ? "company" : user.role === "lead" ? "team" : "self";
  const teamFilter = scope === "company" ? text(params.get("team"), 40) : "";
  const team = scope === "team" ? (user.teamId ?? "") : teamFilter || null;

  const people = await query<{ id: string; name: string; email: string; role: Role; active: boolean; team_id: string | null; team_name: string | null; last_seen: Date | null; last_login: Date | null }>(
    `select u.id, u.name, u.email, u.role, u.active, u.team_id, t.name as team_name,
            (select max(a.created_at) from audit_log a where a.user_id = u.id) as last_seen,
            (select max(a.created_at) from audit_log a where a.user_id = u.id and a.action = 'login') as last_login
       from users u left join teams t on t.id = u.team_id
      where u.company_id = $1 and ($2::text is null or u.team_id = $2 or u.id = $3) and ($4::boolean = false or u.id = $3)
      order by u.role, u.name`,
    [user.companyId, team, user.id, scope === "self"],
  );
  const ids = people.map((p) => p.id);
  const picked = text(params.get("user"), 40);
  const focus = picked && ids.includes(picked) ? [picked] : ids;

  const stats = new Map<string, MemberStats>(
    people.map((p) => [
      p.id,
      {
        id: p.id,
        name: p.name,
        email: p.email,
        role: p.role,
        active: p.active,
        teamId: p.team_id,
        teamName: p.team_name,
        lastSeen: p.last_seen ? p.last_seen.toISOString() : null,
        lastLogin: p.last_login ? p.last_login.toISOString() : null,
        cur: emptyMetrics(),
        prev: emptyMetrics(),
        overdue: 0,
        stale: 0,
        unapproved: 0,
        openClients: 0,
        avgDaysToBuy: null,
      },
    ]),
  );
  const add = (userId: string | null, cur: boolean, metric: MetricKey, n: number) => {
    const m = userId ? stats.get(userId) : undefined;
    if (m) m[cur ? "cur" : "prev"][metric] += n;
  };
  const span = [user.companyId, ids, range.from, range.prevFrom, range.to];

  const audits = await query<{ user_id: string; action: string; cur: boolean; n: number }>(
    `select user_id, action, created_at >= $3 as cur, count(*)::int as n from audit_log
      where company_id = $1 and user_id = any($2) and created_at >= $4 and created_at < $5 and action = any($6)
      group by 1, 2, 3`,
    [...span, ACTIONS],
  );
  for (const r of audits) add(r.user_id, r.cur, METRIC_OF[r.action], r.n);

  const created = await query<{ owner_id: string; cur: boolean; n: number }>(
    `select owner_id, created_at >= $3 as cur, count(*)::int as n from clients
      where company_id = $1 and owner_id = any($2) and created_at >= $4 and created_at < $5 group by 1, 2`,
    span,
  );
  for (const r of created) add(r.owner_id, r.cur, "clientsNew", r.n);

  const contacts = await query<{ user_id: string; cur: boolean; n: number }>(
    `select user_id, happened_at >= $3 as cur, count(*)::int as n from client_events
      where company_id = $1 and user_id = any($2) and kind <> 'status' and happened_at >= $4 and happened_at < $5 group by 1, 2`,
    span,
  );
  for (const r of contacts) add(r.user_id, r.cur, "contacts", r.n);

  const bought = await query<{ owner_id: string; cur: boolean; n: number; days: number | null }>(
    `select c.owner_id, e.happened_at >= $3 as cur, count(*)::int as n, avg(extract(epoch from (e.happened_at - c.created_at)) / 86400)::float as days
       from client_events e join clients c on c.id = e.client_id
      where e.company_id = $1 and c.owner_id = any($2) and e.kind = 'status' and e.body = 'bought' and e.happened_at >= $4 and e.happened_at < $5
      group by 1, 2`,
    span,
  );
  for (const r of bought) {
    add(r.owner_id, r.cur, "bought", r.n);
    const m = stats.get(r.owner_id);
    if (m && r.cur && r.days !== null) m.avgDaysToBuy = Math.round(r.days * 10) / 10;
  }

  const overdue = await query<{ owner_id: string; n: number }>(
    `select c.owner_id, count(*)::int as n from client_events e join clients c on c.id = e.client_id
      where e.company_id = $1 and c.owner_id = any($2) and not e.next_done and e.next_at is not null and e.next_at < now() group by 1`,
    [user.companyId, ids],
  );
  for (const r of overdue) {
    const m = stats.get(r.owner_id);
    if (m) m.overdue = r.n;
  }

  const stale = await query<{ owner_id: string; n: number }>(
    `select c.owner_id, count(*)::int as n from clients c
      where c.company_id = $1 and c.owner_id = any($2) and c.status = any($3)
        and coalesce((select max(e.happened_at) from client_events e where e.client_id = c.id and e.kind in ${INTERACTION_SQL}), '-infinity'::timestamptz) < now() - make_interval(days => $4)
      group by 1`,
    [user.companyId, ids, OPEN_STATUSES, STALE_DAYS],
  );
  for (const r of stale) {
    const m = stats.get(r.owner_id);
    if (m) m.stale = r.n;
  }

  const unapproved = await query<{ user_id: string; n: number }>(
    `select user_id, count(*)::int as n from reports
      where company_id = $1 and user_id = any($2) and body->'review'->>'status' = 'requested'
        and (body->'review'->>'requestedAt')::timestamptz < now() - make_interval(hours => $3)
      group by 1`,
    [user.companyId, ids, REVIEW_STALE_HOURS],
  );
  for (const r of unapproved) {
    const m = stats.get(r.user_id);
    if (m) m.unapproved = r.n;
  }

  const byStatus = await query<{ owner_id: string; status: ClientStatus; n: number }>(
    "select owner_id, status, count(*)::int as n from clients where company_id = $1 and owner_id = any($2) group by 1, 2",
    [user.companyId, focus],
  );
  const funnel = Object.fromEntries(CLIENT_STATUSES.map((s) => [s, 0])) as Record<ClientStatus, number>;
  for (const r of byStatus) {
    funnel[r.status] = (funnel[r.status] ?? 0) + r.n;
    const m = stats.get(r.owner_id);
    if (m && OPEN_STATUSES.includes(r.status)) m.openClients += r.n;
  }
  if (focus.length !== ids.length) {
    const open = await query<{ owner_id: string; n: number }>(
      "select owner_id, count(*)::int as n from clients where company_id = $1 and owner_id = any($2) and status = any($3) group by 1",
      [user.companyId, ids, OPEN_STATUSES],
    );
    for (const r of open) {
      const m = stats.get(r.owner_id);
      if (m) m.openClients = r.n;
    }
  }

  const keys = bucketKeys(range);
  const series = new Map(keys.map((k) => [k, emptyMetrics()]));
  const put = (bucket: string, metric: MetricKey, n: number) => {
    const row = series.get(bucket);
    if (row) row[metric] += n;
  };
  const sparams = [user.companyId, focus, range.from, range.to, range.bucket];
  const bucketOf = (col: string) => `to_char(date_trunc($5, ${col} at time zone 'UTC'), 'YYYY-MM-DD')`;
  for (const r of await query<{ b: string; action: string; n: number }>(
    `select ${bucketOf("created_at")} as b, action, count(*)::int as n from audit_log
      where company_id = $1 and user_id = any($2) and created_at >= $3 and created_at < $4 and action = any($6) group by 1, 2`,
    [...sparams, ACTIONS],
  ))
    put(r.b, METRIC_OF[r.action], r.n);
  for (const r of await query<{ b: string; n: number }>(
    `select ${bucketOf("created_at")} as b, count(*)::int as n from clients where company_id = $1 and owner_id = any($2) and created_at >= $3 and created_at < $4 group by 1`,
    sparams,
  ))
    put(r.b, "clientsNew", r.n);
  for (const r of await query<{ b: string; n: number }>(
    `select ${bucketOf("happened_at")} as b, count(*)::int as n from client_events
      where company_id = $1 and user_id = any($2) and kind <> 'status' and happened_at >= $3 and happened_at < $4 group by 1`,
    sparams,
  ))
    put(r.b, "contacts", r.n);
  for (const r of await query<{ b: string; n: number }>(
    `select ${bucketOf("e.happened_at")} as b, count(*)::int as n from client_events e join clients c on c.id = e.client_id
      where e.company_id = $1 and c.owner_id = any($2) and e.kind = 'status' and e.body = 'bought' and e.happened_at >= $3 and e.happened_at < $4 group by 1`,
    sparams,
  ))
    put(r.b, "bought", r.n);

  const log = await query<{ id: string; user_id: string | null; actor: string; role: string; action: string; target: string; detail: string; created_at: Date }>(
    `select id::text, user_id, actor, role, action, target, detail, created_at from audit_log
      where company_id = $1 and user_id = any($2) order by created_at desc, id desc limit 150`,
    [user.companyId, focus],
  );
  const teams = scope === "company" ? await query<TeamRef>("select id, name from teams where company_id = $1 order by name", [user.companyId]) : [];

  const data: ActivityData = {
    scope,
    period: { preset, ...range },
    members: [...stats.values()],
    series: keys.map((bucket) => ({ bucket, values: series.get(bucket) ?? emptyMetrics() })),
    funnel,
    teams,
    log: log as unknown as ActivityData["log"],
    goals: await goalProgress(user.companyId, people.filter((p) => p.active && ["manager", "lead", "user"].includes(p.role)).map((p) => p.id), tzOf(user.market)),
    canEditGoals: scope !== "self",
  };
  return Response.json(data);
}

export const GET = route(handleGET);
