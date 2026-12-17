import { guestPublicReport } from "@/lib/server/publicReport";
import { fail } from "@/lib/server/http";
import { route } from "@/lib/server/route";

async function handleGET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { report, state } = await guestPublicReport(token);
  if (!state) return fail(404, "Звіт не знайдено.");
  return Response.json({ report, state }, { headers: { "cache-control": "no-store" } });
}

export const GET = route(handleGET);
