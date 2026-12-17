import { fail, text } from "@/lib/server/http";
import { portalClientByToken, portalReports } from "@/lib/server/portal";
import { reportForPortal } from "@/lib/server/publicReport";
import { route } from "@/lib/server/route";

async function handleGET(_request: Request, { params }: { params: Promise<{ token: string; rid: string }> }) {
  const { token, rid } = await params;
  const client = await portalClientByToken(token);
  if (!client) return fail(404, "Посилання більше не діє. Попросіть менеджера надіслати нове.");
  const reportId = text(rid, 40);
  if (!(await portalReports(client)).some((r) => r.id === reportId)) return fail(404, "Звіт не знайдено.");
  const report = await reportForPortal(reportId, client.company_id, `/api/public/portal/${token}/report/${reportId}/photo`);
  if (!report) return fail(404, "Звіт не знайдено.");
  return Response.json({ report }, { headers: { "cache-control": "no-store" } });
}

export const GET = route(handleGET);
