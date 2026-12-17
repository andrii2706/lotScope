import { query } from "@/lib/server/db";
import { fail, text } from "@/lib/server/http";
import { PORTAL_TOKEN_RE } from "@/lib/server/portal";
import { parseDataUrl } from "@/lib/server/reports";
import { route } from "@/lib/server/route";

async function handleGET(_request: Request, { params }: { params: Promise<{ token: string; jid: string }> }) {
  const { token, jid } = await params;
  if (!PORTAL_TOKEN_RE.test(token)) return fail(404, "Фото не знайдено.");
  const rows = await query<{ photo: string | null }>(
    `select j.photo from client_journey j join clients c on c.id = j.client_id join companies co on co.id = c.company_id
      where c.portal_token = $1 and j.id = $2 and not co.suspended`,
    [token, text(jid, 40)],
  );
  const parsed = rows[0]?.photo ? parseDataUrl(rows[0].photo) : null;
  if (!parsed) return fail(404, "Фото не знайдено.");
  return new Response(new Uint8Array(parsed.bytes), { headers: { "content-type": parsed.type, "cache-control": "private, max-age=600", "x-content-type-options": "nosniff" } });
}

export const GET = route(handleGET);
