import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { readJson } from "@/lib/server/http";
import { pushConfigured, vapidPublicKey } from "@/lib/server/push";
import { route } from "@/lib/server/route";
import { botUsername, telegramConfigured } from "@/lib/server/telegram";
import { normalizePrefs } from "@/lib/shared/prefs";

async function load(userId: string) {
  const rows = await query<{ prefs: unknown; telegram_id: string | null; pushes: number }>(
    "select prefs, telegram_id, (select count(*)::int from push_subscriptions p where p.user_id = u.id) as pushes from users u where id = $1",
    [userId],
  );
  return rows[0];
}

async function handleGET() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const row = await load(user.id);
  return Response.json({
    prefs: normalizePrefs(row?.prefs),
    telegram: { configured: telegramConfigured() && Boolean(botUsername()), linked: Boolean(row?.telegram_id), bot: botUsername() },
    push: { configured: pushConfigured(), publicKey: vapidPublicKey(), devices: row?.pushes ?? 0 },
    email: { configured: Boolean(process.env.RESEND_API_KEY) },
  });
}

async function handlePUT(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const body = await readJson<{ notify?: unknown }>(request);
  const current = normalizePrefs((await load(user.id))?.prefs);
  const next = normalizePrefs({ ...current, notify: { ...current.notify, ...(body?.notify && typeof body.notify === "object" ? body.notify : {}) } });
  await query("update users set prefs = prefs || $2::jsonb where id = $1", [user.id, JSON.stringify({ notify: next.notify })]);
  return Response.json({ prefs: next });
}

export const GET = route(handleGET);
export const PUT = route(handlePUT);
