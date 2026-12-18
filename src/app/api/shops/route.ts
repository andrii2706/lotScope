import { audit } from "@/lib/server/audit";
import { requireUser } from "@/lib/server/auth";
import { fail, readJson } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { countShops, insertShop, listShops } from "@/lib/server/shops";
import { MAX_SHOPS, normalizeShop } from "@/lib/shared/shops";

async function handleGET() {
  const user = await requireUser("settings");
  if (user instanceof Response) return user;
  return Response.json({ shops: await listShops(user.companyId) });
}

async function handlePOST(request: Request) {
  const user = await requireUser("settings");
  if (user instanceof Response) return user;
  const input = normalizeShop(await readJson(request));
  if (!input) return fail(400, "Вкажіть назву СТО.");
  if ((await countShops(user.companyId)) >= MAX_SHOPS) return fail(409, "У компанії вже 100 СТО. Видаліть зайві, щоб додати нове.");
  const shop = await insertShop(user.companyId, input);
  await audit(user, "shop_add", shop.name, shop.city);
  return Response.json({ shop });
}

export const GET = route(handleGET);
export const POST = route(handlePOST);
