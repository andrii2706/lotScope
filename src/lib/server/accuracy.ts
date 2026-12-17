import { query } from "./db.ts";
import { ACTUAL_AFTER_DAYS, accuracyRow, daysSince } from "../shared/accuracy.ts";
import type { AccuracyRow, AwaitingActual, BenchmarkSample } from "@/types/accuracy";
import type { Report } from "@/types/report";

export interface PeopleFilter {
  userId?: string | null;
  teamId?: string | null;
}

const FACT = "coalesce((r.body->'actualRepair'->>'usd')::numeric, 0) > 0";
const LIVE = "r.body->>'status' is null and coalesce(r.body->>'demo', 'false') <> 'true'";

export async function accuracyRows(companyId: string, filter: PeopleFilter, demo = false): Promise<AccuracyRow[]> {
  const rows = await query<{ id: string; user_id: string | null; author: string | null; body: Record<string, unknown> }>(
    `select r.id, r.user_id, u.name as author, jsonb_build_object('lot', r.body->'lot', 'analysis', r.body->'analysis', 'expert', r.body->'expert', 'actualRepair', r.body->'actualRepair') as body
       from reports r left join users u on u.id = r.user_id
      where r.company_id = $1 and ${FACT} and r.body->>'status' is null and (coalesce(r.body->>'demo', 'false') = 'true') = $4
        and ($2::text is null or r.user_id = $2)
        and ($3::text is null or u.team_id = $3)
      order by r.body->'actualRepair'->>'at' desc
      limit 5000`,
    [companyId, filter.userId ?? null, filter.teamId ?? null, demo],
  );
  return rows
    .map((r) => accuracyRow({ ...(r.body as unknown as Report), id: r.id, authorId: r.user_id ?? "", authorName: r.author ?? "" }))
    .filter((r): r is AccuracyRow => r !== null);
}

export async function awaitingActual(companyId: string, filter: PeopleFilter, limit = 50, now = Date.now()): Promise<AwaitingActual[]> {
  const rows = await query<{ report_id: string; title: string; client_id: string; client_name: string; author_id: string | null; author_name: string | null; bought_at: string }>(
    `select r.id as report_id, r.title, cl.id as client_id, cl.name as client_name, r.user_id as author_id, au.name as author_name, cl.outcome->>'at' as bought_at
       from clients cl
       join reports r on r.id = cl.outcome->>'reportId' and r.company_id = cl.company_id
       left join users au on au.id = r.user_id
      where cl.company_id = $1 and cl.status in ('bought', 'delivered') and cl.outcome->>'kind' = 'bought'
        and (cl.outcome->>'at')::timestamptz < now() - make_interval(days => $2)
        and not (${FACT}) and ${LIVE}
        and ($3::text is null or r.user_id = $3)
        and ($4::text is null or au.team_id = $4)
      order by (cl.outcome->>'at')::timestamptz
      limit $5`,
    [companyId, ACTUAL_AFTER_DAYS, filter.userId ?? null, filter.teamId ?? null, limit],
  );
  return rows.map((r) => ({
    reportId: r.report_id,
    title: r.title,
    clientId: r.client_id,
    clientName: r.client_name,
    authorId: r.author_id,
    authorName: r.author_name ?? "",
    boughtAt: new Date(r.bought_at).toISOString(),
    days: daysSince(r.bought_at, now) ?? ACTUAL_AFTER_DAYS,
  }));
}

export async function benchmarkSamples(): Promise<{ samples: BenchmarkSample[]; companies: number; agreed: number }> {
  const totals = await query<{ companies: number; agreed: number }>(
    `select count(*)::int as companies, count(*) filter (where coalesce((settings->>'shareAccuracy')::boolean, false))::int as agreed
       from companies where kind = 'team' and not suspended`,
  );
  const rows = await query<{ id: string; company_id: string; market: string | null; body: Record<string, unknown> }>(
    `select r.id, r.company_id, c.settings->>'market' as market, jsonb_build_object('lot', r.body->'lot', 'analysis', r.body->'analysis', 'actualRepair', r.body->'actualRepair') as body
       from reports r join companies c on c.id = r.company_id
      where c.kind = 'team' and not c.suspended and coalesce((c.settings->>'shareAccuracy')::boolean, false)
        and ${FACT} and ${LIVE}
      limit 50000`,
  );
  const samples: BenchmarkSample[] = [];
  for (const r of rows) {
    const row = accuracyRow({ ...(r.body as unknown as Report), id: r.id, expert: undefined, authorName: "" });
    if (!row) continue;
    const at = Date.parse(row.at);
    samples.push({ company: r.company_id, month: Number.isFinite(at) ? new Date(at).toISOString().slice(0, 7) : "", market: r.market === "pl" ? "pl" : "ua", make: row.make, damage: row.damage, aiErrorPct: row.aiErrorPct });
  }
  return { samples, companies: totals[0]?.companies ?? 0, agreed: totals[0]?.agreed ?? 0 };
}
