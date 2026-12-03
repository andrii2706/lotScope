import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { fail, readJson, text } from "@/lib/server/http";
import { pushConfigured, sendPush } from "@/lib/server/push";
import { route } from "@/lib/server/route";

const MAX_DEVICES = 10;

async function handlePOST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!pushConfigured()) return fail(503, "Сповіщення в браузері ще не налаштовані.");
  const body = await readJson<{ subscription?: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }; test?: unknown }>(request);
  if (body?.test === true) {
    const sent = await sendPush(user.id, { title: "LotScope", body: "Сповіщення працюють.", url: "/me" });
    return Response.json({ sent });
  }
  const endpoint = text(body?.subscription?.endpoint, 800);
  const p256dh = text(body?.subscription?.keys?.p256dh, 200);
  const auth = text(body?.subscription?.keys?.auth, 100);
  if (!/^https:\/\//.test(endpoint) || !p256dh || !auth) return fail(400, "Не вдалося увімкнути сповіщення в цьому браузері.");
  await query(
    `insert into push_subscriptions (endpoint, user_id, keys) values ($1, $2, $3::jsonb)
     on conflict (endpoint) do update set user_id = excluded.user_id, keys = excluded.keys`,
    [endpoint, user.id, JSON.stringify({ p256dh, auth })],
  );
  await query(
    `delete from push_subscriptions where user_id = $1 and endpoint not in (select endpoint from push_subscriptions where user_id = $1 order by created_at desc limit $2)`,
    [user.id, MAX_DEVICES],
  );
  return Response.json({ ok: true });
}

async function handleDELETE(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const body = await readJson<{ endpoint?: unknown }>(request);
  const endpoint = text(body?.endpoint, 800);
  if (endpoint) await query("delete from push_subscriptions where endpoint = $1 and user_id = $2", [endpoint, user.id]);
  return Response.json({ ok: true });
}

export const POST = route(handlePOST);
export const DELETE = route(handleDELETE);
