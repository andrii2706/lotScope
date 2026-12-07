import { query } from "./db.ts";

export interface DueItem {
  clientId: string;
  clientName: string;
  nextStep: string;
  nextAt: string;
}

export async function dueItems(userId: string, until: Date, limit = 50): Promise<DueItem[]> {
  const rows = await query<{ id: string; name: string; next_step: string; next_at: Date }>(
    `select c.id, c.name, e.next_step, e.next_at from client_events e join clients c on c.id = e.client_id
      where c.owner_id = $1 and not e.next_done and e.next_at is not null and e.next_at <= $2 and c.status not in ('delivered', 'lost')
      order by e.next_at limit $3`,
    [userId, until, limit],
  );
  return rows.map((r) => ({ clientId: r.id, clientName: r.name, nextStep: r.next_step, nextAt: r.next_at.toISOString() }));
}

export async function unseenMatches(userId: string): Promise<number> {
  const rows = await query<{ n: number }>(
    "select count(*)::int as n from client_matches m join clients c on c.id = m.client_id where c.owner_id = $1 and not m.seen and c.status not in ('bought', 'delivered', 'lost')",
    [userId],
  );
  return rows[0]?.n ?? 0;
}

export const tzOf = (market: string | null | undefined) => (market === "pl" ? "Europe/Warsaw" : "Europe/Kyiv");

export function endOfDayIn(tz: string, now = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const elapsed = get("hour") * 3600 + get("minute") * 60 + get("second");
  return new Date(now.getTime() + (86_400 - elapsed) * 1000 - 1000);
}
