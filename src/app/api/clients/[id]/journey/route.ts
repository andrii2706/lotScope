import { audit, clientAudit } from "@/lib/server/audit";
import { newId, requireUser } from "@/lib/server/auth";
import { findClient } from "@/lib/server/clients";
import { query } from "@/lib/server/db";
import { fail, readJson, text } from "@/lib/server/http";
import { notifyClientStep, portalClientById, portalState } from "@/lib/server/portal";
import { parseDataUrl } from "@/lib/server/reports";
import { route } from "@/lib/server/route";
import { withLang } from "@/lib/shared/i18n";
import { JOURNEY_LABEL, JOURNEY_NOTE_MAX, JOURNEY_PHOTO_MAX, PORTAL_STATUSES_WITH_JOURNEY, cleanDay, isJourneyStep } from "@/lib/shared/portal";

interface Ctx {
  params: Promise<{ id: string }>;
}

async function handlePOST(request: Request, { params }: Ctx) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const client = await findClient(user, text((await params).id, 40));
  if (!client) return fail(404, "Клієнта не знайдено.");
  if (!PORTAL_STATUSES_WITH_JOURNEY.includes(client.status)) return fail(409, "Шлях авто ведуть після купівлі.");
  const body = await readJson<{ step?: unknown; at?: unknown; note?: unknown; photo?: unknown; notify?: unknown }>(request);
  if (!isJourneyStep(body?.step)) return fail(400, "Оберіть етап.");
  const at = cleanDay(body.at);
  if (!at) return fail(400, "Вкажіть дату етапу.");
  const note = text(body.note, JOURNEY_NOTE_MAX);
  let photo: string | null = null;
  if (body.photo !== undefined && body.photo !== null && body.photo !== "") {
    if (typeof body.photo !== "string" || body.photo.length > JOURNEY_PHOTO_MAX || !parseDataUrl(body.photo)) return fail(400, "Фото має бути JPEG, PNG або WEBP до 1 МБ.");
    photo = body.photo;
  }
  await query(
    `insert into client_journey (id, client_id, company_id, step, at, note, photo, user_id) values ($1, $2, $3, $4, $5, $6, $7, $8)
     on conflict (client_id, step) do update set at = excluded.at, note = excluded.note, photo = coalesce(excluded.photo, client_journey.photo), user_id = excluded.user_id, created_at = now()`,
    [newId(), client.id, user.companyId, body.step, at, note, photo, user.id],
  );
  const step = body.step;
  await audit(user, "client_journey", client.name, withLang("uk", () => JOURNEY_LABEL[step]), undefined, clientAudit(client.id, [{ field: "journey", from: "", to: step }]));
  const portal = await portalClientById(client.id);
  const notified = body.notify === true && portal ? await notifyClientStep(portal, { step, at, note }) : { email: false, telegram: false };
  return Response.json({ portal: portal ? await portalState(portal) : null, notified });
}

async function handleDELETE(request: Request, { params }: Ctx) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const client = await findClient(user, text((await params).id, 40));
  if (!client) return fail(404, "Клієнта не знайдено.");
  const entryId = text(new URL(request.url).searchParams.get("entry"), 40);
  const rows = await query<{ step: string }>("delete from client_journey where id = $1 and client_id = $2 returning step", [entryId, client.id]);
  if (!rows[0]) return fail(404, "Етап не знайдено.");
  const step = rows[0].step;
  await audit(user, "client_journey", client.name, isJourneyStep(step) ? `${withLang("uk", () => JOURNEY_LABEL[step])}: скасовано` : "скасовано", undefined, clientAudit(client.id, [{ field: "journey", from: step, to: "" }]));
  const portal = await portalClientById(client.id);
  return Response.json({ portal: portal ? await portalState(portal) : null });
}

export const POST = route(handlePOST);
export const DELETE = route(handleDELETE);
