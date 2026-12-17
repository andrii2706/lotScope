import { requireUser } from "@/lib/server/auth";
import { activeManagers, billingConfig, billingStatus, ORDER_COLUMNS, toOrder } from "@/lib/server/billing";
import { query } from "@/lib/server/db";
import { route } from "@/lib/server/route";
import { providersConfigured } from "@/lib/server/payments";
import { normalizeBuyer, providerOptions } from "@/lib/shared/billing";
import type { BillingPageData } from "@/types/billing";

async function handleGET() {
  const user = await requireUser("billing");
  if (user instanceof Response) return user;
  const [config, status, managers] = await Promise.all([billingConfig(), billingStatus(user.companyId), activeManagers(user.companyId)]);
  const orders = await query<Parameters<typeof toOrder>[0]>(`select ${ORDER_COLUMNS} from billing_orders o where o.company_id = $1 and o.kind <> 'guest' order by o.created_at desc limit 50`, [user.companyId]);
  const last = (await query<{ buyer: unknown }>("select buyer from billing_orders where company_id = $1 and provider = 'invoice' order by created_at desc limit 1", [user.companyId]))[0];
  const data: BillingPageData = {
    status,
    plans: config.plans.filter((p) => p.enabled),
    packs: config.packs,
    yearlyDiscountPct: config.yearlyDiscountPct,
    currency: user.market === "pl" ? "PLN" : "USD",
    providers: providerOptions(user.market, config.providers, providersConfigured()),
    orders: orders.map(toOrder),
    buyer: last ? normalizeBuyer(last.buyer) : { name: user.companyName, code: "" },
    activeManagers: managers,
  };
  return Response.json(data);
}

export const GET = route(handleGET);
