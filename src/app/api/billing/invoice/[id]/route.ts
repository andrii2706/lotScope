import { requireUser } from "@/lib/server/auth";
import { billingConfig } from "@/lib/server/billing";
import { query } from "@/lib/server/db";
import { fail, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { INVOICE_VALID_DAYS, normalizeBuyer } from "@/lib/shared/billing";
import { can } from "@/lib/shared/roles";
import type { InvoiceView, OrderStatus } from "@/types/billing";

async function handleGET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const admin = can(user, "console");
  if (!admin && !can(user, "billing")) return fail(403, "Немає доступу.");
  const id = text((await params).id, 40);
  const row = (
    await query<{ number: string | null; created_at: Date; title: string; amount: string; currency: string; status: OrderStatus; buyer: unknown; company: string }>(
      `select o.number, o.created_at, o.title, o.amount, o.currency, o.status, o.buyer, c.name as company
         from billing_orders o join companies c on c.id = o.company_id
        where o.id = $1 and o.provider = 'invoice' and ($2::boolean or o.company_id = $3)`,
      [id, admin, user.companyId],
    )
  )[0];
  if (!row) return fail(404, "Рахунок не знайдено.");
  const config = await billingConfig();
  const view: InvoiceView = {
    number: row.number ?? "",
    createdAt: row.created_at.toISOString(),
    title: row.title,
    amount: Number(row.amount),
    currency: row.currency,
    status: row.status,
    seller: config.seller,
    buyer: normalizeBuyer(row.buyer),
    company: row.company,
    validDays: INVOICE_VALID_DAYS,
  };
  return Response.json(view);
}

export const GET = route(handleGET);
