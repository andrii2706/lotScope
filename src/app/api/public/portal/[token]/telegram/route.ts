import { fail } from "@/lib/server/http";
import { createPortalTelegramLink, portalClientByToken } from "@/lib/server/portal";
import { route } from "@/lib/server/route";
import { botUsername, telegramConfigured } from "@/lib/server/telegram";

async function handlePOST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const client = await portalClientByToken(token);
  if (!client) return fail(404, "Посилання більше не діє. Попросіть менеджера надіслати нове.");
  if (!telegramConfigured() || !botUsername()) return fail(409, "Сповіщення в Telegram зараз недоступні.", "telegram bot is not configured");
  return Response.json({ url: await createPortalTelegramLink(client.id) });
}

export const POST = route(handlePOST);
