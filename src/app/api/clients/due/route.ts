import { requireUser } from "@/lib/server/auth";
import { route } from "@/lib/server/route";
import { dueItems, unseenMatches } from "@/lib/server/reminders";

async function handleGET(request: Request) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const raw = Date.parse(new URL(request.url).searchParams.get("until") ?? "");
  const until = Number.isFinite(raw) && Math.abs(raw - Date.now()) < 2 * 86400_000 ? new Date(raw) : new Date(Date.now() + 12 * 3600_000);
  const items = await dueItems(user.id, until);
  const now = Date.now();
  return Response.json({
    count: items.length,
    overdue: items.filter((i) => Date.parse(i.nextAt) < now).length,
    items: items.slice(0, 5),
    matches: await unseenMatches(user.id),
  });
}

export const GET = route(handleGET);
