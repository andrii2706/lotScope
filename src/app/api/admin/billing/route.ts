import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { registerGuestHooks } from "@/lib/server/guest";
import { audit } from "@/lib/server/audit";
import { billingConfig, markOrderPaid, ORDER_COLUMNS, saveBillingConfig, toOrder } from "@/lib/server/billing";
import { query } from "@/lib/server/db";
import { fail, readJson, text } from "@/lib/server/http";
import { providersConfigured } from "@/lib/server/payments";
import { route } from "@/lib/server/route";
import { requireSuperadmin } from "@/lib/server/superadmin";
import { normalizeBillingConfig } from "@/lib/shared/billing";
import type { AdminBillingData } from "@/types/billing";

export const maxDuration = 300;

registerGuestHooks((fn) => after(fn));

async function handleGET(request: Request) {
  const user = await requireSuperadmin();
  if (user instanceof Response) return user;
  const all = new URL(request.url).searchParams.get("orders") === "all";
  const orders = await query<Parameters<typeof toOrder>[0]>(
    `select ${ORDER_COLUMNS}, c.name as company_name from billing_orders o left join companies c on c.id = o.company_id
      where ($1::boolean or (o.status = 'pending' and o.provider = 'invoice')) order by o.created_at desc limit 200`,
    [all],
  );
  const data: AdminBillingData = { config: await billingConfig(), configured: providersConfigured(), orders: orders.map(toOrder) };
  return Response.json(data);
}

async function handlePUT(request: Request) {
  const user = await requireSuperadmin();
  if (user instanceof Response) return user;
  const body = await readJson<{ config?: unknown }>(request);
  if (!body?.config) return fail(400, "Не вдалося прочитати запит.");
  const raw = body.config as { plans?: unknown; packs?: unknown };
  const withIds = (list: unknown) => (Array.isArray(list) ? list.map((x) => (x && typeof x === "object" && !(x as { id?: unknown }).id ? { ...x, id: `p${randomBytes(4).toString("hex")}` } : x)) : list);
  const config = normalizeBillingConfig({ ...raw, plans: withIds(raw.plans), packs: withIds(raw.packs) });
  const used = await query<{ plan_id: string }>("select distinct subscription->>'planId' as plan_id from companies where subscription->>'mode' = 'plan'");
  if (used.some((u) => u.plan_id && !config.plans.some((p) => p.id === u.plan_id))) {
    return fail(409, "Тариф, на якому є компанії, не можна видалити. Вимкніть його, щоб нові компанії його не бачили.");
  }
  await saveBillingConfig(config);
  await audit(user, "billing_prices", "", `${config.plans.length} / ${config.packs.length}`, null);
  return Response.json({ config });
}

async function handlePOST(request: Request) {
  const user = await requireSuperadmin();
  if (user instanceof Response) return user;
  const body = await readJson<{ action?: unknown; orderId?: unknown }>(request);
  const id = text(body?.orderId, 40);
  const row = (await query<{ title: string; company_id: string; number: string | null }>("select title, company_id, number from billing_orders where id = $1", [id]))[0];
  if (!row) return fail(404, "Платіж не знайдено.");
  if (body?.action === "paid") {
    const result = await markOrderPaid(id, { by: user.email, manual: true });
    if (result === "stale") return fail(409, "Тариф компанії змінився або рахунок прострочено, тому залишок старого тарифу вже не можна зарахувати. Скасуйте цей рахунок і задайте тариф вручну на сторінці компанії.");
    if (result !== "paid") return fail(409, "Цей платіж уже закрито.");
    await audit(user, "billing_paid", row.number || row.title, row.title, row.company_id);
    return Response.json({ ok: true });
  }
  if (body?.action === "cancel") {
    const res = await query("update billing_orders set status = 'cancelled' where id = $1 and status in ('pending', 'failed') and provider = 'invoice' returning id", [id]);
    if (!res.length) return fail(409, "Цей платіж уже закрито.");
    await audit(user, "billing_cancel", row.number || row.title, row.title, row.company_id);
    return Response.json({ ok: true });
  }
  return fail(400, "Невідома дія.");
}

export const GET = route(handleGET);
export const PUT = route(handlePUT);
export const POST = route(handlePOST);
