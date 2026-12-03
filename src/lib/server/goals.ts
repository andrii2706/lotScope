import { companySettings } from "./company.ts";
import { query } from "./db.ts";
import { goalsFor, normalizePrefs } from "../shared/prefs.ts";
import type { Goals } from "@/types/prefs";

export interface GoalProgress {
  goals: Goals;
  custom: boolean;
  done: Goals;
}

export function monthStartIn(tz: string, now = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const local = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  const offset = local - Math.floor(now.getTime() / 1000) * 1000;
  return new Date(Date.UTC(get("year"), get("month") - 1, 1) - offset);
}

export async function goalProgress(companyId: string, userIds: string[], tz: string): Promise<Record<string, GoalProgress>> {
  if (!userIds.length) return {};
  const settings = await companySettings(companyId);
  const from = monthStartIn(tz);
  const prefs = await query<{ id: string; prefs: unknown }>("select id, prefs from users where id = any($1)", [userIds]);
  const counts = await query<{ id: string; analyses: number; contacts: number; deals: number }>(
    `select u.id,
            (select count(*)::int from audit_log a where a.user_id = u.id and a.action = 'analyze' and a.created_at >= $2) as analyses,
            (select count(*)::int from client_events e where e.user_id = u.id and e.kind <> 'status' and e.happened_at >= $2) as contacts,
            (select count(*)::int from client_events e join clients c on c.id = e.client_id where c.owner_id = u.id and e.kind = 'status' and e.body = 'bought' and e.happened_at >= $2) as deals
       from users u where u.id = any($1)`,
    [userIds, from],
  );
  const out: Record<string, GoalProgress> = {};
  for (const p of prefs) {
    const np = normalizePrefs(p.prefs);
    const c = counts.find((x) => x.id === p.id);
    out[p.id] = { goals: goalsFor(np, settings), custom: np.goals !== null, done: { analyses: c?.analyses ?? 0, contacts: c?.contacts ?? 0, deals: c?.deals ?? 0 } };
  }
  return out;
}
