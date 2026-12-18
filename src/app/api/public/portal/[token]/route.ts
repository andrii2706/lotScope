import { fail } from "@/lib/server/http";
import { portalClientByToken, publicPortal } from "@/lib/server/portal";
import { route } from "@/lib/server/route";

async function handleGET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const client = await portalClientByToken(token);
  if (!client) return fail(404, "Посилання більше не діє. Попросіть менеджера надіслати нове.");
  const count = new URL(request.url).searchParams.get("view") === "1";
  return Response.json({ portal: await publicPortal(client, token, count) }, { headers: { "cache-control": "no-store" } });
}

export const GET = route(handleGET);
