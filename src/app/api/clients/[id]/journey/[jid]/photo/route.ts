import { requireUser } from "@/lib/server/auth";
import { findClient } from "@/lib/server/clients";
import { query } from "@/lib/server/db";
import { fail, text } from "@/lib/server/http";
import { parseDataUrl } from "@/lib/server/reports";
import { route } from "@/lib/server/route";

async function handleGET(_request: Request, { params }: { params: Promise<{ id: string; jid: string }> }) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const { id, jid } = await params;
  const client = await findClient(user, text(id, 40));
  if (!client) return fail(404, "Фото не знайдено.");
  const rows = await query<{ photo: string | null }>("select photo from client_journey where id = $1 and client_id = $2", [text(jid, 40), client.id]);
  const parsed = rows[0]?.photo ? parseDataUrl(rows[0].photo) : null;
  if (!parsed) return fail(404, "Фото не знайдено.");
  return new Response(new Uint8Array(parsed.bytes), { headers: { "content-type": parsed.type, "cache-control": "private, max-age=600", "x-content-type-options": "nosniff" } });
}

export const GET = route(handleGET);
