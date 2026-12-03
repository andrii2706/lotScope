import { requireUser } from "@/lib/server/auth";
import { findClient } from "@/lib/server/clients";
import { query } from "@/lib/server/db";
import { fail, text } from "@/lib/server/http";
import { clientMatches, refreshClientMatches } from "@/lib/server/matches";
import { ProviderError, auctionConfigured } from "@/lib/server/provider";
import { route } from "@/lib/server/route";

interface Ctx {
  params: Promise<{ id: string }>;
}

async function handleGET(_request: Request, { params }: Ctx) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const client = await findClient(user, text((await params).id, 40));
  if (!client) return fail(404, "Клієнта не знайдено.");
  const matches = await clientMatches(client.id);
  if (client.ownerId === user.id && matches.some((m) => !m.seen)) await query("update client_matches set seen = true where client_id = $1 and not seen", [client.id]);
  return Response.json({ matches, configured: auctionConfigured() });
}

async function handlePOST(_request: Request, { params }: Ctx) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const client = await findClient(user, text((await params).id, 40));
  if (!client) return fail(404, "Клієнта не знайдено.");
  if (!client.wish.cars.trim()) return fail(400, "Спершу вкажіть марку й модель у запиті клієнта.");
  if (!auctionConfigured()) return fail(503, "Пошук лотів зараз недоступний.");
  try {
    const added = await refreshClientMatches(client.id, client.wish);
    return Response.json({ added, matches: await clientMatches(client.id) });
  } catch (error) {
    if (error instanceof ProviderError) return fail(502, error.message);
    throw error;
  }
}

export const GET = route(handleGET);
export const POST = route(handlePOST);
