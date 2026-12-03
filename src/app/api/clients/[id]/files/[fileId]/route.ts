import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { fail, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { findClient } from "@/lib/server/clients";
import { isHistoryMediaType } from "@/lib/server/reports";

async function handleGET(_request: Request, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const p = await params;
  const id = text(p.id, 40);
  if (!(await findClient(user, id))) return fail(404, "Файл не знайдено.");
  const rows = await query<{ name: string; media_type: string; data: string }>("select name, media_type, data from client_files where id = $1 and client_id = $2", [text(p.fileId, 40), id]);
  const row = rows[0];
  if (!row || !isHistoryMediaType(row.media_type)) return fail(404, "Файл не знайдено.");
  return new Response(new Uint8Array(Buffer.from(row.data, "base64")), {
    headers: {
      "content-type": row.media_type,
      "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(row.name)}`,
      "x-content-type-options": "nosniff",
      "cache-control": "private, max-age=3600",
    },
  });
}

export const GET = route(handleGET);
