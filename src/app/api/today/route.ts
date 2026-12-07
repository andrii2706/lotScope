import { requireUser } from "@/lib/server/auth";
import { CLIENT_SELECT, rowToClient, type ClientRow } from "@/lib/server/clients";
import { query } from "@/lib/server/db";
import { goalProgress } from "@/lib/server/goals";
import { endOfDayIn, tzOf } from "@/lib/server/reminders";
import { route } from "@/lib/server/route";
import type { ActiveLot } from "@/types/auction";
import type { ClientStatus, ClientWish } from "@/types/clients";
import type { TodayData } from "@/types/today";

async function handleGET() {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const tz = tzOf(user.market);
  const end = endOfDayIn(tz);
  const steps = await query<{ event_id: string; id: string; name: string; wish: ClientWish | null; status: ClientStatus; phone: string; email: string; messenger: string; next_step: string; next_at: Date }>(
    `select e.id as event_id, c.id, c.name, c.wish, c.status, c.phone, c.email, c.messenger, e.next_step, e.next_at
       from client_events e join clients c on c.id = e.client_id
      where c.company_id = $1 and c.owner_id = $2 and not e.next_done and e.next_at is not null and e.next_at <= $3
        and c.status not in ('delivered', 'lost')
      order by e.next_at limit 30`,
    [user.companyId, user.id, end],
  );
  const clients = await query<ClientRow>(`${CLIENT_SELECT} where c.company_id = $1 and c.owner_id = $2 order by c.updated_at desc limit 300`, [user.companyId, user.id]);
  const matches = await query<{ client_id: string; name: string; lot: ActiveLot }>(
    `select m.client_id, c.name, m.lot from client_matches m join clients c on c.id = m.client_id
      where c.company_id = $1 and c.owner_id = $2 and c.status not in ('bought', 'delivered', 'lost')
      order by m.seen, m.created_at desc limit 6`,
    [user.companyId, user.id],
  );
  const goals = user.companyId ? (await goalProgress(user.companyId, [user.id], tz))[user.id] : undefined;
  const data: TodayData = {
    steps: steps.map((r) => ({
      eventId: r.event_id,
      clientId: r.id,
      clientName: r.name,
      car: (r.wish?.cars ?? "").split(/[,;\n]/)[0]?.trim() ?? "",
      status: r.status,
      phone: r.phone,
      email: r.email,
      messenger: r.messenger,
      nextStep: r.next_step,
      nextAt: r.next_at.toISOString(),
    })),
    clients: clients.map(rowToClient),
    matches: matches.map((m) => ({ clientId: m.client_id, clientName: m.name, lot: m.lot })),
    goals: goals ? { goals: goals.goals, done: goals.done } : null,
    endOfDay: end.toISOString(),
  };
  return Response.json(data);
}

export const GET = route(handleGET);
