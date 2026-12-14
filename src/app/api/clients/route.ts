import { audit, clientAudit } from "@/lib/server/audit";
import { clientChanges } from "@/lib/shared/clientDiff";
import { newId, requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { fail, readJson } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { CLIENT_SELECT, canAssign, clientScope, clientScopeParams, clientScopeSql, findClient, ownerAllowed, ownerOptions, rowToClient, type ClientRow } from "@/lib/server/clients";
import { cleanText, isChannel, isClientStatus, normalizeInstagram, normalizeWish } from "@/lib/shared/clients";
import { normalizeSource } from "@/lib/shared/sources";


async function handleGET(request: Request) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const params = new URL(request.url).searchParams;
  if (params.get("only") === "owners") return Response.json({ clients: [], owners: await ownerOptions(user), canAssign: canAssign(user) });
  const status = params.get("status");
  const owner = cleanText(params.get("owner"), 40);
  const q = cleanText(params.get("q"), 80).toLowerCase();
  const rows = await query<ClientRow>(
    `${CLIENT_SELECT}
      where c.company_id = $1 and ${clientScopeSql("c", 2)}
        and ($5::text is null or c.status = $5)
        and ($6 = '' or c.owner_id = $6)
        and ($7 = '' or lower(c.name) like '%' || $7 || '%' or c.phone like '%' || $7 || '%' or lower(c.email) like '%' || $7 || '%' or lower(c.wish->>'cars') like '%' || $7 || '%')
      order by c.updated_at desc limit 500`,
    [user.companyId, ...clientScopeParams(clientScope(user)), isClientStatus(status) ? status : null, owner, q],
  );
  return Response.json({ clients: rows.map(rowToClient), owners: await ownerOptions(user), canAssign: canAssign(user) });
}

async function handlePOST(request: Request) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const body = await readJson<Record<string, unknown>>(request);
  const name = cleanText(body?.name, 120);
  if (!name) return fail(400, "Вкажіть ім'я клієнта.");
  const instagram = normalizeInstagram(body?.instagram);
  if (body?.instagram !== undefined && (typeof body.instagram !== "string" || (body.instagram.trim() && !instagram))) {
    return fail(400, "Вкажіть коректний Instagram username або посилання на профіль.");
  }
  const ownerId = cleanText(body?.ownerId, 40) || user.id;
  if (!(await ownerAllowed(user, ownerId))) return fail(403, "Цьому працівнику не можна призначити клієнта.");
  const id = newId();
  await query(
    `insert into clients (id, company_id, owner_id, name, phone, email, messenger, instagram, source, note, wish, channel)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12)`,
    [
      id,
      user.companyId,
      ownerId,
      name,
      cleanText(body?.phone, 40),
      cleanText(body?.email, 120),
      cleanText(body?.messenger, 80),
      instagram,
      normalizeSource(body?.source),
      cleanText(body?.note, 2000),
      JSON.stringify(normalizeWish(body?.wish)),
      isChannel(body?.channel) ? body.channel : "",
    ],
  );
  const created = await findClient(user, id);
  await audit(user, "client_create", name, "", undefined, clientAudit(id, clientChanges(null, created)));
  return Response.json({ client: created });
}

export const GET = route(handleGET);
export const POST = route(handlePOST);
