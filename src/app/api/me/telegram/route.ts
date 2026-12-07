import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { fail } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { botUsername, telegramConfigured } from "@/lib/server/telegram";
import { createLinkCode } from "@/lib/server/telegramBot";

async function handlePOST() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!telegramConfigured() || !botUsername()) return fail(503, "Telegram-бот ще не налаштований. Зверніться до адміністратора.");
  return Response.json(await createLinkCode(user.id));
}

async function handleDELETE() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  await query("update users set telegram_id = null where id = $1", [user.id]);
  return Response.json({ ok: true });
}

export const POST = route(handlePOST);
export const DELETE = route(handleDELETE);
