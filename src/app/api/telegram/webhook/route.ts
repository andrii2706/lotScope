import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { handleUpdate } from "@/lib/server/telegramBot";
import { telegramConfigured, webhookSecret } from "@/lib/server/telegram";

export const maxDuration = 300;

function sameSecret(given: string | null): boolean {
  const want = webhookSecret();
  if (!want || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!telegramConfigured() || !sameSecret(request.headers.get("x-telegram-bot-api-secret-token"))) return new Response("forbidden", { status: 403 });
  const update = await request.json().catch(() => null);
  if (update && typeof update === "object") {
    try {
      await handleUpdate(update, (fn) => after(fn));
    } catch (error) {
      console.error("[telegram] update", error);
    }
  }
  return Response.json({ ok: true });
}
