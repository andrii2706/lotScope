import { audit, clientAudit } from "@/lib/server/audit";
import { requireUser } from "@/lib/server/auth";
import { findClient } from "@/lib/server/clients";
import { query } from "@/lib/server/db";
import { fail, readJson, text } from "@/lib/server/http";
import { newPortalToken, portalClientById, portalState } from "@/lib/server/portal";
import { route } from "@/lib/server/route";
import type { CurrentUser } from "@/types/auth";

interface Ctx {
  params: Promise<{ id: string }>;
}

async function load(user: CurrentUser, ctx: Ctx) {
  const id = text((await ctx.params).id, 40);
  const client = await findClient(user, id);
  if (!client) return null;
  return portalClientById(client.id);
}

async function handleGET(_request: Request, ctx: Ctx) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const client = await load(user, ctx);
  if (!client) return fail(404, "Клієнта не знайдено.");
  return Response.json({ portal: await portalState(client) });
}

async function handlePOST(_request: Request, ctx: Ctx) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const client = await load(user, ctx);
  if (!client) return fail(404, "Клієнта не знайдено.");
  if (!client.portal_token) {
    await query("update clients set portal_token = $2, portal_views = 0, portal_viewed_at = null where id = $1", [client.id, newPortalToken()]);
    await audit(user, "client_portal", client.name, "увімкнено", undefined, clientAudit(client.id, [{ field: "portal", from: "", to: "on" }]));
  }
  const fresh = await portalClientById(client.id);
  return Response.json({ portal: fresh ? await portalState(fresh) : null });
}

async function handlePATCH(request: Request, ctx: Ctx) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const client = await load(user, ctx);
  if (!client) return fail(404, "Клієнта не знайдено.");
  const body = await readJson<{ showReports?: unknown }>(request);
  if (typeof body?.showReports !== "boolean") return fail(400, "Нічого змінювати.");
  await query("update clients set portal_reports = $2 where id = $1", [client.id, body.showReports]);
  if (client.portal_reports !== body.showReports) {
    await audit(user, "client_portal", client.name, body.showReports ? "звіти показано" : "звіти приховано", undefined, clientAudit(client.id, [{ field: "showReports", from: client.portal_reports ? "on" : "off", to: body.showReports ? "on" : "off" }]));
  }
  const fresh = await portalClientById(client.id);
  return Response.json({ portal: fresh ? await portalState(fresh) : null });
}

async function handleDELETE(_request: Request, ctx: Ctx) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const client = await load(user, ctx);
  if (!client) return fail(404, "Клієнта не знайдено.");
  await query("update clients set portal_token = null, portal_views = 0, portal_viewed_at = null, portal_telegram_id = null where id = $1", [client.id]);
  await query("delete from portal_telegram_links where client_id = $1", [client.id]);
  if (client.portal_token) await audit(user, "client_portal", client.name, "вимкнено", undefined, clientAudit(client.id, [{ field: "portal", from: "on", to: "" }]));
  const fresh = await portalClientById(client.id);
  return Response.json({ portal: fresh ? await portalState(fresh) : null });
}

export const GET = route(handleGET);
export const POST = route(handlePOST);
export const PATCH = route(handlePATCH);
export const DELETE = route(handleDELETE);
