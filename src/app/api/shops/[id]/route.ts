import { audit } from "@/lib/server/audit";
import { requireUser } from "@/lib/server/auth";
import { fail, readJson, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { deleteShop, updateShop } from "@/lib/server/shops";
import { normalizeShop } from "@/lib/shared/shops";

interface Ctx {
  params: Promise<{ id: string }>;
}

async function handlePUT(request: Request, { params }: Ctx) {
  const user = await requireUser("settings");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const input = normalizeShop(await readJson(request));
  if (!input) return fail(400, "Вкажіть назву СТО.");
  if (!(await updateShop(user.companyId, id, input))) return fail(404, "СТО не знайдено.");
  await audit(user, "shop_edit", input.name, input.active ? "" : "вимкнено");
  return Response.json({ ok: true });
}

async function handleDELETE(_request: Request, { params }: Ctx) {
  const user = await requireUser("settings");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const name = await deleteShop(user.companyId, id);
  if (name == null) return fail(404, "СТО не знайдено.");
  await audit(user, "shop_delete", name);
  return Response.json({ ok: true });
}

export const PUT = route(handlePUT);
export const DELETE = route(handleDELETE);
