import { audit, clientAudit } from "@/lib/server/audit";
import { newId, requireUser } from "@/lib/server/auth";
import { query, tx } from "@/lib/server/db";
import { fail, readJson, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { findClient, parseWhen } from "@/lib/server/clients";
import { KIND_LABEL, cleanText, isEventKind } from "@/lib/shared/clients";
import { withLang } from "@/lib/shared/i18n";

interface Ctx {
  params: Promise<{ id: string }>;
}

async function handlePOST(request: Request, { params }: Ctx) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const client = await findClient(user, id);
  if (!client) return fail(404, "Клієнта не знайдено.");
  const body = await readJson<Record<string, unknown>>(request);
  if (!isEventKind(body?.kind)) return fail(400, "Оберіть тип контакту.");
  const kind = body.kind;
  const note = cleanText(body?.body, 4000);
  const nextStep = cleanText(body?.nextStep, 300);
  const nextAt = parseWhen(body?.nextAt);
  if (!note && !nextStep) return fail(400, "Опишіть, про що говорили, або вкажіть наступний крок.");
  if (nextStep && !nextAt) return fail(400, "Вкажіть дату наступного кроку.");
  const happenedAt = parseWhen(body?.happenedAt) ?? new Date();
  if (happenedAt.getTime() > Date.now() + 5 * 60_000) return fail(400, "Дата контакту не може бути в майбутньому.");
  const eventId = newId();
  await tx(async (c) => {
    if (nextStep) await c.query("update client_events set next_done = true where client_id = $1 and not next_done and next_at is not null", [id]);
    await c.query(
      `insert into client_events (id, client_id, company_id, user_id, author, kind, body, happened_at, next_step, next_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [eventId, id, user.companyId, user.id, user.name, kind, note, happenedAt, nextStep, nextStep ? nextAt : null],
    );
    await c.query("update clients set updated_at = now() where id = $1", [id]);
  });
  await audit(
    user,
    "client_contact",
    client.name,
    withLang("uk", () => KIND_LABEL[kind]),
    undefined,
    clientAudit(id, [
      { field: "contact", from: "", to: kind },
      ...(note ? [{ field: "text", from: "", to: note.slice(0, 400) }] : []),
      ...(nextStep ? [{ field: "nextStep", from: "", to: nextStep }] : []),
      ...(nextStep && nextAt ? [{ field: "nextAt", from: "", to: nextAt.toISOString() }] : []),
    ]),
  );
  return Response.json({ id: eventId });
}

async function handlePATCH(request: Request, { params }: Ctx) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const client = await findClient(user, id);
  if (!client) return fail(404, "Клієнта не знайдено.");
  const body = await readJson<{ eventId?: unknown; done?: unknown }>(request);
  const eventId = text(body?.eventId, 40);
  if (!eventId || typeof body?.done !== "boolean") return fail(400, "Нічого змінювати.");
  const rows = await query<{ next_step: string }>("update client_events set next_done = $3 where id = $1 and client_id = $2 and next_at is not null returning next_step", [eventId, id, body.done]);
  if (!rows.length) return fail(404, "Запис не знайдено.");
  await audit(user, "client_step", client.name, rows[0].next_step, undefined, clientAudit(id, [{ field: "nextStep", from: "", to: rows[0].next_step }, { field: "stepDone", from: String(!body.done), to: String(body.done) }]));
  return Response.json({ ok: true });
}

export const POST = route(handlePOST);
export const PATCH = route(handlePATCH);
