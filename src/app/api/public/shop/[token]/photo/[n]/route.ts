import { query } from "@/lib/server/db";
import { fail } from "@/lib/server/http";
import { parseDataUrl } from "@/lib/server/reports";
import { route } from "@/lib/server/route";
import { findShopLink } from "@/lib/server/shops";

async function handleGET(_request: Request, { params }: { params: Promise<{ token: string; n: string }> }) {
  const { token, n } = await params;
  const idx = Number.parseInt(n, 10);
  if (!Number.isInteger(idx) || idx < 0) return fail(404, "Фото не знайдено.");
  const link = await findShopLink(token);
  if (!link || link.expired) return fail(404, "Фото не знайдено.");
  const rows = await query<{ data: string }>("select data from report_photos where report_id = $1 and idx = $2", [link.report_id, idx]);
  const parsed = rows[0] ? parseDataUrl(rows[0].data) : null;
  if (!parsed) return fail(404, "Фото не знайдено.");
  return new Response(new Uint8Array(parsed.bytes), { headers: { "content-type": parsed.type, "cache-control": "private, max-age=600" } });
}

export const GET = route(handleGET);
