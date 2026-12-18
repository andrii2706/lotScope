import { query } from "@/lib/server/db";
import { fail, text } from "@/lib/server/http";
import { portalClientByToken, portalReports } from "@/lib/server/portal";
import { parseDataUrl } from "@/lib/server/reports";
import { route } from "@/lib/server/route";

async function handleGET(_request: Request, { params }: { params: Promise<{ token: string; rid: string; n: string }> }) {
  const { token, rid, n } = await params;
  const idx = Number.parseInt(n, 10);
  if (!Number.isInteger(idx) || idx < 0) return fail(404, "Фото не знайдено.");
  const client = await portalClientByToken(token);
  if (!client) return fail(404, "Фото не знайдено.");
  const reportId = text(rid, 40);
  if (!(await portalReports(client)).some((r) => r.id === reportId)) return fail(404, "Фото не знайдено.");
  const rows = await query<{ data: string }>("select data from report_photos where report_id = $1 and idx = $2", [reportId, idx]);
  const parsed = rows[0] ? parseDataUrl(rows[0].data) : null;
  if (!parsed) return fail(404, "Фото не знайдено.");
  return new Response(new Uint8Array(parsed.bytes), { headers: { "content-type": parsed.type, "cache-control": "private, max-age=600", "x-content-type-options": "nosniff" } });
}

export const GET = route(handleGET);
