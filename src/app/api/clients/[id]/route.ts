import { audit, clientAudit } from "@/lib/server/audit";
import { clientChanges } from "@/lib/shared/clientDiff";
import { newId, requireUser } from "@/lib/server/auth";
import { query, tx } from "@/lib/server/db";
import { fail, readJson, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { canAssign, findClient, ownerAllowed, ownerOptions, rowToEvent, type EventRow } from "@/lib/server/clients";
import { reportScope, reportScopeParams, reportScopeSql } from "@/lib/server/scope";
import { STATUS_LABEL, cleanText, isChannel, isClientStatus, normalizeInstagram, normalizeWish } from "@/lib/shared/clients";
import { normalizeSource } from "@/lib/shared/sources";
import { withLang } from "@/lib/shared/i18n";
import { LOST_REASON_LABEL, normalizeOutcome, outcomeKindFor } from "@/lib/shared/outcome";
import type { ClientOutcome, ClientReportLink } from "@/types/clients";

interface Ctx {
  params: Promise<{ id: string }>;
}

async function handleGET(_request: Request, { params }: Ctx) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const client = await findClient(user, id);
  if (!client) return fail(404, "Клієнта не знайдено.");
  const events = await query<EventRow>(
    "select id, kind, body, happened_at, next_step, next_at, next_done, author, user_id from client_events where client_id = $1 order by happened_at desc, created_at desc limit 300",
    [id],
  );
  const files = await query<{ id: string; event_id: string | null; name: string; media_type: string }>("select id, event_id, name, media_type from client_files where client_id = $1 order by created_at", [id]);
  const reports = await query<{ id: string; title: string; created_at: Date; author: string | null }>(
    `select r.id, r.title, r.created_at, u.name as author from reports r left join users u on u.id = r.user_id
      where r.client_id = $1 and r.company_id = $2 and ${reportScopeSql("r", 3)} order by r.created_at desc limit 100`,
    [id, user.companyId, ...reportScopeParams(reportScope(user))],
  );
  const links: ClientReportLink[] = reports.map((r) => ({ id: r.id, title: r.title, createdAt: r.created_at.toISOString(), author: r.author }));
  return Response.json({
    client,
    events: events.map((e) => rowToEvent(e, files, id)),
    reports: links,
    owners: await ownerOptions(user),
    canAssign: canAssign(user),
  });
}

async function handlePATCH(request: Request, { params }: Ctx) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const client = await findClient(user, id);
  if (!client) return fail(404, "Клієнта не знайдено.");
  const body = await readJson<Record<string, unknown>>(request);
  if (!body) return fail(400, "Нічого змінювати.");
  const sets: string[] = [];
  const values: unknown[] = [id];
  const put = (column: string, value: unknown, cast = "") => {
    values.push(value);
    sets.push(`${column} = $${values.length}${cast}`);
  };
  if ("name" in body) {
    const name = cleanText(body.name, 120);
    if (!name) return fail(400, "Вкажіть ім'я клієнта.");
    put("name", name);
  }
  if ("phone" in body) put("phone", cleanText(body.phone, 40));
  if ("email" in body) put("email", cleanText(body.email, 120));
  if ("messenger" in body) put("messenger", cleanText(body.messenger, 80));
  if ("instagram" in body) {
    const instagram = normalizeInstagram(body.instagram);
    if (typeof body.instagram !== "string" || (body.instagram.trim() && !instagram)) {
      return fail(400, "Вкажіть коректний Instagram username або посилання на профіль.");
    }
    put("instagram", instagram);
  }
  if ("source" in body) put("source", normalizeSource(body.source));
  if ("channel" in body) put("channel", isChannel(body.channel) ? body.channel : "");
  if ("note" in body) put("note", cleanText(body.note, 2000));
  if ("wish" in body) put("wish", JSON.stringify(normalizeWish(body.wish)), "::jsonb");
  let ownerChanged = "";
  if ("ownerId" in body) {
    const ownerId = cleanText(body.ownerId, 40);
    if (!canAssign(user) || !ownerId || !(await ownerAllowed(user, ownerId))) return fail(403, "Цьому працівнику не можна призначити клієнта.");
    if (ownerId !== client.ownerId) {
      put("owner_id", ownerId);
      ownerChanged = ownerId;
    }
  }
  let statusChanged = "";
  const nextStatus = "status" in body ? body.status : client.status;
  if ("status" in body) {
    if (!isClientStatus(body.status)) return fail(400, "Невідомий статус.");
    if (body.status !== client.status) {
      put("status", body.status);
      sets.push("status_at = now()");
      statusChanged = body.status;
    }
  }
  let outcome: ClientOutcome | null | undefined;
  if (isClientStatus(nextStatus)) {
    const kind = outcomeKindFor(nextStatus);
    if ("outcome" in body) {
      outcome = normalizeOutcome(body.outcome);
      if (outcome && outcome.kind !== kind) return fail(400, "Результат не відповідає етапу клієнта.");
      if (outcome?.kind === "bought" && outcome.reportId) {
        const own = await query<{ title: string }>(
          `select r.title from reports r where r.id = $1 and r.company_id = $2 and (r.client_id = $3 or (r.client_id is null and ${reportScopeSql("r", 4)}))`,
          [outcome.reportId, user.companyId, id, ...reportScopeParams(reportScope(user))],
        );
        if (!own[0]) return fail(404, "Звіт не знайдено.");
        if (!outcome.car) outcome = { ...outcome, car: own[0].title };
      }
    } else if (statusChanged && kind !== (client.outcome?.kind ?? null) && !(kind === "bought" && client.outcome?.kind === "bought")) {
      outcome = null;
    }
    if (outcome !== undefined) put("outcome", outcome ? JSON.stringify(outcome) : null, "::jsonb");
  }
  if (!sets.length) return Response.json({ client });
  sets.push("updated_at = now()");
  await tx(async (c) => {
    await c.query(`update clients set ${sets.join(", ")} where id = $1`, values);
    if (outcome?.kind === "bought" && outcome.reportId) await c.query("update reports set client_id = $2 where id = $1 and client_id is null", [outcome.reportId, id]);
    if (statusChanged === "lost") await c.query("update client_events set next_done = true where client_id = $1 and not next_done and next_at is not null", [id]);
    if (statusChanged) {
      await c.query("insert into client_events (id, client_id, company_id, user_id, author, kind, body) values ($1, $2, $3, $4, $5, 'status', $6)", [
        newId(),
        id,
        user.companyId,
        user.id,
        user.name,
        statusChanged,
      ]);
    }
  });
  const after = await findClient(user, id);
  const extra = clientAudit(id, clientChanges(client, after));
  if (outcome) await audit(user, outcome.kind === "bought" ? "client_deal" : "client_lost", client.name, outcome.kind === "bought" ? `${outcome.car}${outcome.priceUsd ? `, ${outcome.priceUsd} $` : ""}` : withLang("uk", () => LOST_REASON_LABEL[outcome.reason]), undefined, extra);
  else if (statusChanged) await audit(user, "client_status", client.name, withLang("uk", () => STATUS_LABEL[statusChanged as keyof typeof STATUS_LABEL]), undefined, extra);
  else if (ownerChanged) await audit(user, "client_owner", client.name, after?.ownerName ?? "", undefined, extra);
  else if (extra.changes?.length) await audit(user, "client_update", client.name, "", undefined, extra);
  return Response.json({ client: after });
}

async function handleDELETE(_request: Request, { params }: Ctx) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const client = await findClient(user, id);
  if (!client) return Response.json({ ok: true });
  if (client.ownerId !== user.id && !canAssign(user)) return fail(403, "Видалити клієнта може його менеджер або керівник.");
  await query("delete from clients where id = $1", [id]);
  await audit(user, "client_delete", client.name, client.phone, undefined, clientAudit(id, clientChanges(client, null)));
  return Response.json({ ok: true });
}

export const GET = route(handleGET);
export const PATCH = route(handlePATCH);
export const DELETE = route(handleDELETE);
