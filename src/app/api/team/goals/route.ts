import { audit } from "@/lib/server/audit";
import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { fail, readJson, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { normalizeGoals } from "@/lib/shared/prefs";

async function handlePUT(request: Request) {
  const user = await requireUser("activity");
  if (user instanceof Response) return user;
  if (user.role !== "admin" && user.role !== "lead") return fail(403, "Цілі змінює керівник або адміністратор.");
  const body = await readJson<{ userId?: unknown; goals?: unknown }>(request);
  const id = text(body?.userId, 40);
  const rows = await query<{ name: string; team_id: string | null }>("select name, team_id from users where id = $1 and company_id = $2", [id, user.companyId]);
  const target = rows[0];
  if (!target || (user.role === "lead" && (!user.teamId || target.team_id !== user.teamId))) return fail(404, "Працівника не знайдено.");
  const goals = body?.goals === null ? null : normalizeGoals(body?.goals);
  await query("update users set prefs = jsonb_set(prefs, '{goals}', $2::jsonb) where id = $1", [id, JSON.stringify(goals)]);
  await audit(user, "goals", target.name, goals ? `${goals.analyses}/${goals.contacts}/${goals.deals}` : "");
  return Response.json({ ok: true });
}

export const PUT = route(handlePUT);
