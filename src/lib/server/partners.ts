import { billingConfig } from "./billing.ts";
import { query } from "./db.ts";
import { makeReferral, normalizeReferralState, parseSource, sourceValue, sumMoney } from "../shared/partners.ts";
import { t } from "../shared/i18n.ts";
import type { MoneySum, Partner, PartnersData, Referral, ReferralInvite, ReferredCompany, SourceOption } from "@/types/partners";

interface PartnerRow {
  id: string;
  code: string;
  name: string;
  contact: string;
  commission_pct: string;
  active: boolean;
}

export async function referralFromSource(source: unknown, companyId: string, now = new Date()): Promise<Referral | null | "invalid"> {
  if (source === "" || source === null || source === undefined) return null;
  const parsed = parseSource(source);
  if (!parsed) return "invalid";
  const terms = (await billingConfig()).referral;
  if (parsed.kind === "company") {
    if (parsed.id === companyId) return "invalid";
    const c = (await query<{ id: string; ref_code: string | null }>("select id, ref_code from companies where id = $1 and kind = 'team'", [parsed.id]))[0];
    return c ? makeReferral("company", c.id, c.ref_code ?? "", terms, 0, now) : "invalid";
  }
  const p = (await query<PartnerRow>("select * from partners where id = $1", [parsed.id]))[0];
  return p ? makeReferral("partner", p.id, p.code, terms, Number(p.commission_pct), now) : "invalid";
}

export async function setReferral(companyId: string, source: unknown): Promise<Referral | null | "invalid"> {
  const before = normalizeReferralState((await query<{ referral: unknown }>("select referral from companies where id = $1", [companyId]))[0]?.referral);
  const parsed = parseSource(source);
  if (before && parsed && before.kind === parsed.kind && before.id === parsed.id) return before;
  const next = await referralFromSource(source, companyId);
  if (next === "invalid") return next;
  await query("update companies set referral = $2::jsonb where id = $1", [companyId, next ? JSON.stringify(next) : null]);
  return next;
}

export async function sourceOptions(): Promise<SourceOption[]> {
  const [companies, partners] = await Promise.all([
    query<{ id: string; name: string }>("select id, name from companies where kind = 'team' order by name limit 500"),
    query<{ id: string; name: string }>("select id, name from partners where active order by name"),
  ]);
  return [
    ...partners.map((p) => ({ value: sourceValue("partner", p.id), label: t("Партнер · {v0}", { v0: p.name }) })),
    ...companies.map((c) => ({ value: sourceValue("company", c.id), label: t("Код компанії · {v0}", { v0: c.name }) })),
  ];
}

export async function inviteBy(kind: "ref" | "partner", code: string): Promise<ReferralInvite | null> {
  const terms = (await billingConfig()).referral;
  if (kind === "ref") {
    const c = (await query<{ name: string }>("select name from companies where ref_code = $1 and kind = 'team' and not suspended", [code]))[0];
    return c ? { name: c.name, discountPct: terms.discountPct } : null;
  }
  const p = (await query<{ name: string }>("select name from partners where code = $1 and active", [code]))[0];
  return p ? { name: p.name, discountPct: terms.partnerDiscount ? terms.discountPct : 0 } : null;
}

interface PaidRow {
  company_id: string;
  amount: string;
  currency: string;
  paid_at: Date;
  discount: string | null;
  base: string | null;
}

interface CommissionRow {
  partner_id: string;
  company_id: string | null;
  amount: string;
  currency: string;
  paid_out_at: Date | null;
}

const money = (amount: string | number, currency: string): MoneySum => ({ amount: Number(amount), currency });

export async function partnersData(): Promise<PartnersData> {
  const [partners, companies, paid, commissions] = await Promise.all([
    query<PartnerRow>("select * from partners order by active desc, name"),
    query<{ id: string; name: string; referral: unknown }>("select id, name, referral from companies where referral is not null and kind = 'team' order by created_at desc limit 500"),
    query<PaidRow>("select company_id, amount, currency, paid_at, item->>'discount' as discount, item->>'baseCurrency' as base from billing_orders where status = 'paid' and kind <> 'guest' and company_id in (select id from companies where referral is not null) order by paid_at"),
    query<CommissionRow>("select partner_id, company_id, amount, currency, paid_out_at from partner_commissions"),
  ]);
  const names = new Map((await query<{ id: string; name: string }>("select id, name from companies where kind = 'team'")).map((c) => [c.id, c.name]));
  const partnerName = new Map(partners.map((p) => [p.id, p.name]));
  const paidBy = new Map<string, PaidRow[]>();
  for (const r of paid) paidBy.set(r.company_id, [...(paidBy.get(r.company_id) ?? []), r]);
  const yearAgo = Date.now() - 365 * 86_400_000;

  const referred: ReferredCompany[] = [];
  const partnerOf = new Map<string, string>();
  for (const c of companies) {
    const ref = normalizeReferralState(c.referral);
    if (!ref) continue;
    if (ref.kind === "partner") partnerOf.set(c.id, ref.id);
    const orders = paidBy.get(c.id) ?? [];
    const own = commissions.filter((x) => x.company_id === c.id);
    const discounted = orders.find((o) => Number(o.discount) > 0);
    referred.push({
      id: c.id,
      name: c.name,
      source: ref.kind === "partner" ? partnerName.get(ref.id) ?? ref.code : names.get(ref.id) ?? ref.code,
      kind: ref.kind,
      at: ref.at,
      firstPaidAt: orders[0]?.paid_at.toISOString() ?? null,
      discount: discounted ? money(discounted.discount ?? 0, discounted.base || discounted.currency) : null,
      bonus: ref.bonus,
      bonusTo: ref.kind === "company" ? names.get(ref.id) ?? "" : "",
      payments: sumMoney(orders.map((o) => money(o.amount, o.currency))),
      commission: sumMoney(own.map((x) => money(x.amount, x.currency))),
      commissionPaid: own.length > 0 && own.every((x) => x.paid_out_at),
    });
  }

  const list: Partner[] = partners.map((p) => {
    const mine = referred.filter((r) => partnerOf.get(r.id) === p.id);
    const own = commissions.filter((x) => x.partner_id === p.id);
    return {
      id: p.id,
      code: p.code,
      name: p.name,
      contact: p.contact,
      commissionPct: Number(p.commission_pct),
      active: p.active,
      companies: mine.length,
      paying: mine.filter((r) => r.firstPaidAt).length,
      payments: sumMoney(mine.flatMap((r) => r.payments)),
      owed: sumMoney(own.filter((x) => !x.paid_out_at).map((x) => money(x.amount, x.currency))),
    };
  });

  const recent = referred.filter((r) => Date.parse(r.at) >= yearAgo);
  return {
    partners: list,
    companies: referred,
    stats: {
      referred: recent.length,
      paying: recent.filter((r) => r.firstPaidAt).length,
      payments: sumMoney(recent.flatMap((r) => r.payments)),
      owed: sumMoney(commissions.filter((x) => !x.paid_out_at).map((x) => money(x.amount, x.currency))),
    },
    sources: await sourceOptions(),
  };
}
