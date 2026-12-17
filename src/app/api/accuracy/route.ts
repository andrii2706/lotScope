import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { accuracyRows, awaitingActual, type PeopleFilter } from "@/lib/server/accuracy";
import { accuracyReport, isAccuracyPeriod } from "@/lib/shared/accuracy";
import type { AccuracyData } from "@/types/accuracy";
import type { TeamRef } from "@/types/team";

async function handleGET(request: Request) {
  const user = await requireUser("accuracy");
  if (user instanceof Response) return user;
  const params = new URL(request.url).searchParams;
  const period = isAccuracyPeriod(params.get("period")) ? (params.get("period") as AccuracyData["period"]) : "12m";
  const scope: AccuracyData["scope"] = user.role === "lead" ? "team" : "company";
  const teams = scope === "company" ? await query<TeamRef>("select id, name from teams where company_id = $1 order by name", [user.companyId]) : [];
  const picked = text(params.get("team"), 40);
  const filter: PeopleFilter =
    scope === "team" ? (user.teamId ? { teamId: user.teamId } : { userId: user.id }) : { teamId: picked && teams.some((tm) => tm.id === picked) ? picked : null };
  const [live, awaiting] = await Promise.all([accuracyRows(user.companyId, filter), awaitingActual(user.companyId, filter)]);
  const demo = live.length === 0;
  const rows = demo ? await accuracyRows(user.companyId, filter, true) : live;
  const data: AccuracyData = { period, scope, teams, report: accuracyReport(rows, period), demo: demo && rows.length > 0, awaiting };
  return Response.json(data);
}

export const GET = route(handleGET);
