import { requireUser } from "@/lib/server/auth";
import { ORDER_COLUMNS, toOrder } from "@/lib/server/billing";
import { query } from "@/lib/server/db";
import { fail, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";

async function handleGET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("billing");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const rows = await query<Parameters<typeof toOrder>[0]>(`select ${ORDER_COLUMNS} from billing_orders o where o.id = $1 and o.company_id = $2`, [id, user.companyId]);
  if (!rows[0]) return fail(404, "Платіж не знайдено.");
  return Response.json({ order: toOrder(rows[0]) });
}

async function handleDELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("billing");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const rows = await query("update billing_orders set status = 'cancelled' where id = $1 and company_id = $2 and status = 'pending' and provider = 'invoice' returning id", [id, user.companyId]);
  if (!rows.length) return fail(409, "Цей рахунок уже не можна скасувати.");
  return Response.json({ ok: true });
}

export const GET = route(handleGET);
export const DELETE = route(handleDELETE);
