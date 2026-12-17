import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { fail, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { reportScope, reportScopeParams, reportScopeSql } from "@/lib/server/scope";
import { similarCases } from "@/lib/server/similar";
import { similarSummary } from "@/lib/shared/similar";
import type { Report } from "@/types/report";
import type { SimilarData } from "@/types/similar";

async function handleGET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("reports");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const scope = reportScopeParams(reportScope(user));
  const rows = await query<{ body: Pick<Report, "lot" | "analysis" | "overrides" | "demo"> & { status?: string } }>(
    `select r.body from reports r where r.id = $1 and r.company_id = $2 and ${reportScopeSql("r", 3)}`,
    [id, user.companyId, ...scope],
  );
  const body = rows[0]?.body;
  if (!body) return fail(404, "Звіт не знайдено.");
  const empty: SimilarData = { cases: [], summary: null };
  if (body.status || body.demo) return Response.json(empty);
  const a = body.analysis;
  const cases = await similarCases(
    user.companyId,
    { make: body.lot.make, model: body.lot.model, year: body.lot.year, primaryDamage: body.lot.primaryDamage, impactZone: a.impactZone, parts: a.damagedParts.map((p) => p.part) },
    id,
  );
  const estimate = { minUsd: body.overrides?.repairMinUsd ?? a.repairMinUsd, maxUsd: body.overrides?.repairMaxUsd ?? a.repairMaxUsd };
  const summary = similarSummary(cases, estimate);
  if (!summary) return Response.json(empty);
  const ids = cases.map((c) => c.id);
  const open = new Set(
    (await query<{ id: string }>(`select r.id from reports r where r.id = any($1::text[]) and r.company_id = $2 and ${reportScopeSql("r", 3)}`, [ids, user.companyId, ...scope])).map((r) => r.id),
  );
  const data: SimilarData = {
    summary,
    cases: cases.map((c) => ({
      id: c.id,
      title: `${c.year || ""} ${c.make} ${c.model}`.trim(),
      damage: c.primaryDamage || c.impactZone,
      parts: c.partNames.slice(0, 3),
      estimateMinUsd: c.estimateMinUsd,
      estimateMaxUsd: c.estimateMaxUsd,
      fact: c.fact,
      factAt: c.factAt,
      open: open.has(c.id),
    })),
  };
  return Response.json(data);
}

export const GET = route(handleGET);
