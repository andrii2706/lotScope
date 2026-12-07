import { audit, clientAudit } from "@/lib/server/audit";
import { newId, requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { fail, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { findClient } from "@/lib/server/clients";
import { MAX_HISTORY_DOC_CHARS, parseHistoryDoc } from "@/lib/server/reports";

const MAX_CLIENT_FILES = 60;

async function handlePOST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const client = await findClient(user, id);
  if (!client) return fail(404, "Клієнта не знайдено.");
  const raw = await request.text();
  if (raw.length > MAX_HISTORY_DOC_CHARS + 2000) return fail(413, "Файл завеликий. Додайте PDF або зображення до 3 МБ.");
  let input: Record<string, unknown>;
  try {
    input = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return fail(400, "Не вдалося прочитати файл.");
  }
  const doc = parseHistoryDoc(input);
  if (!doc) return fail(400, "Підтримуються PDF і зображення.", "файл клієнта не пройшов перевірку типу або розміру");
  const eventId = text(input.eventId, 40);
  if (eventId && !(await query("select 1 from client_events where id = $1 and client_id = $2", [eventId, id])).length) return fail(404, "Запис не знайдено.");
  const count = await query<{ n: number }>("select count(*)::int as n from client_files where client_id = $1", [id]);
  if ((count[0]?.n ?? 0) >= MAX_CLIENT_FILES) return fail(409, "У клієнта вже забагато файлів. Видаліть зайві або додайте посилання в нотатку.");
  const fileId = newId();
  await query("insert into client_files (id, client_id, event_id, name, media_type, data) values ($1, $2, $3, $4, $5, $6)", [fileId, id, eventId || null, doc.name, doc.mediaType, doc.data]);
  await audit(user, "client_file", client.name, doc.name, undefined, clientAudit(id, [{ field: "file", from: "", to: doc.name }]));
  return Response.json({ file: { id: fileId, name: doc.name, mediaType: doc.mediaType, url: `/api/clients/${id}/files/${fileId}` } });
}

export const POST = route(handlePOST);
