import { fail } from "@/lib/server/http";
import { publicReport } from "@/lib/server/publicReport";
import { route } from "@/lib/server/route";

async function handleGET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const count = new URL(request.url).searchParams.get("view") === "1";
  const report = await publicReport(token, count);
  if (!report) return fail(404, "Посилання більше не діє. Попросіть менеджера надіслати нове.");
  return Response.json({ report }, { headers: { "cache-control": "no-store" } });
}

export const GET = route(handleGET);
