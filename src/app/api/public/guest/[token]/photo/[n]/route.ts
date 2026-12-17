import { query } from "@/lib/server/db";
import { fail } from "@/lib/server/http";
import { parseDataUrl } from "@/lib/server/reports";
import { route } from "@/lib/server/route";
import { GUEST_TOKEN_RE } from "@/lib/shared/guest";

async function handleGET(_request: Request, { params }: { params: Promise<{ token: string; n: string }> }) {
  const { token, n } = await params;
  const idx = Number.parseInt(n, 10);
  if (!GUEST_TOKEN_RE.test(token) || !Number.isInteger(idx) || idx < 0) return fail(404, "Фото не знайдено.");
  const rows = await query<{ data: string }>(
    "select p.data from report_photos p join guest_reports g on g.report_id = p.report_id where g.token = $1 and g.paid and g.expires_at > now() and p.idx = $2",
    [token, idx],
  );
  const parsed = rows[0] ? parseDataUrl(rows[0].data) : null;
  if (!parsed) return fail(404, "Фото не знайдено.");
  return new Response(new Uint8Array(parsed.bytes), { headers: { "content-type": parsed.type, "cache-control": "private, max-age=600" } });
}

export const GET = route(handleGET);
