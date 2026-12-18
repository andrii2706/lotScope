import { requireUser } from "@/lib/server/auth";
import { activeManagers, billingConfig, billingStatus, ORDER_COLUMNS, toOrder } from "@/lib/server/billing";
import { query } from "@/lib/server/db";
import { route } from "@/lib/server/route";
import { providersConfigured } from "@/lib/server/payments";
import { billsOf } from "@/lib/server/carBills";
import { normalizeBuyer, providerOptions } from "@/lib/shared/billing";
import { normalizeReferralState, pendingDiscount } from "@/lib/shared/partners";
import type { BillingPageData } from "@/types/billing";

async function handleGET() {
  const user = await requireUser("billing");
  if (user instanceof Response) return user;
  const [config, status, managers] = await Promise.all([billingConfig(), billingStatus(user.companyId), activeManagers(user.companyId)]);
  const orders = await query<Parameters<typeof toOrder>[0]>(`select ${ORDER_COLUMNS} from billing_orders o where o.company_id = $1 and o.kind <> 'guest' order by o.created_at desc limit 50`, [user.companyId]);
  const company = (await query<{ ref_code: string | null; referral: unknown }>("select ref_code, referral from companies where id = $1", [user.companyId]))[0];
  const referred = (await query<{ n: string; paying: string; months: string }>(
    `select count(*) as n,
            count(*) filter (where exists (select 1 from billing_orders o where o.company_id = c.id and o.status = 'paid' and o.kind <> 'guest')) as paying,
            coalesce(sum((c.referral->>'bonusMonths')::int) filter (where c.referral->>'bonus' in ('auto', 'manual')), 0) as months
       from companies c where c.referral->>'kind' = 'company' and c.referral->>'id' = $1`,
    [user.companyId],
  ))[0];
  const own = normalizeReferralState(company?.referral);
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
    bills: await billsOf(user.companyId),
    referral: company?.ref_code && config.referral.discountPct + config.referral.bonusMonths > 0
      ? { code: company.ref_code, discountPct: config.referral.discountPct, bonusMonths: config.referral.bonusMonths, referred: Number(referred?.n ?? 0), paying: Number(referred?.paying ?? 0), months: Number(referred?.months ?? 0) }
      : null,
    discount: pendingDiscount(own) > 0 && own ? { pct: pendingDiscount(own), from: own.kind === "company" ? "company" : "partner" } : null,
  };
  return Response.json(data);
}

export const GET = route(handleGET);
