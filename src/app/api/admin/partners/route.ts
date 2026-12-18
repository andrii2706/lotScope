import { randomBytes } from "node:crypto";
import { audit } from "@/lib/server/audit";
import { billingConfig, saveBillingConfig } from "@/lib/server/billing";
import { query } from "@/lib/server/db";
import { fail, readJson, text } from "@/lib/server/http";
import { partnersData, sourceOptions } from "@/lib/server/partners";
import { route } from "@/lib/server/route";
import { requireSuperadmin } from "@/lib/server/superadmin";
import { normalizeReferral } from "@/lib/shared/billing";
import { partnerCode } from "@/lib/shared/partners";

const csvCell = (v: string | number) => {
  const s = String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

async function payoutCsv() {
  const rows = await query<{ partner: string; contact: string; code: string; company: string | null; title: string; paid_at: Date; amount: string; currency: string; commission: string }>(
    `select p.name as partner, p.contact, p.code, c.name as company, o.title, o.paid_at, o.amount, o.currency, x.amount as commission
       from partner_commissions x join partners p on p.id = x.partner_id join billing_orders o on o.id = x.order_id left join companies c on c.id = x.company_id
      where x.paid_out_at is null order by p.name, o.paid_at`,
  );
  const head = ["partner", "contact", "code", "company", "payment", "paid_at", "amount", "currency", "commission"];
  const body = rows.map((r) => [r.partner, r.contact, r.code, r.company ?? "", r.title, r.paid_at.toISOString().slice(0, 10), r.amount, r.currency, r.commission].map(csvCell).join(";"));
  return new Response(`\uFEFF${[head.join(";"), ...body].join("\r\n")}`, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="lotscope-partner-payouts.csv"', "cache-control": "no-store" },
  });
}

async function handleGET(request: Request) {
  const user = await requireSuperadmin();
  if (user instanceof Response) return user;
  const params = new URL(request.url).searchParams;
  if (params.get("format") === "csv") return payoutCsv();
  if (params.get("only") === "sources") return Response.json({ sources: await sourceOptions() });
  const [data, config] = await Promise.all([partnersData(), billingConfig()]);
  return Response.json({ ...data, terms: config.referral });
}

async function handlePUT(request: Request) {
  const user = await requireSuperadmin();
  if (user instanceof Response) return user;
  const body = await readJson<{ terms?: unknown }>(request);
  if (!body?.terms) return fail(400, "Не вдалося прочитати запит.");
  const config = await billingConfig();
  const terms = normalizeReferral(body.terms);
  await saveBillingConfig({ ...config, referral: terms });
  await audit(user, "partner_terms", "", `${terms.discountPct}% · +${terms.bonusMonths} · ${terms.partnerPct}% · ${terms.months}`, null);
  return Response.json({ terms });
}

async function handlePOST(request: Request) {
  const user = await requireSuperadmin();
  if (user instanceof Response) return user;
  const body = await readJson<Record<string, unknown>>(request);
  const action = body?.action;
  if (action === "save") {
    const name = text(body?.name, 80);
    const code = partnerCode(body?.code);
    const contact = text(body?.contact, 160);
    const pct = Number(body?.commissionPct);
    if (!name) return fail(400, "Вкажіть назву партнера.");
    if (!code) return fail(400, "Код: від 3 до 32 латинських літер, цифр або дефісів.");
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return fail(400, "Комісія — від 0 до 100 %.");
    const id = text(body?.id, 40);
    const clash = await query("select 1 from partners where code = $1 and id <> $2 union all select 1 from companies where ref_code = $1", [code, id]);
    if (clash.length) return fail(409, "Цей код уже використовує інший партнер або компанія.");
    if (id) {
      const res = await query("update partners set name = $2, code = $3, contact = $4, commission_pct = $5, active = $6 where id = $1 returning id", [id, name, code, contact, pct, body?.active !== false]);
      if (!res.length) return fail(404, "Партнера не знайдено.");
    } else {
      await query("insert into partners (id, code, name, contact, commission_pct) values ($1, $2, $3, $4, $5)", [`pt${randomBytes(6).toString("hex")}`, code, name, contact, pct]);
    }
    await audit(user, "partner_save", name, `${code} · ${pct}%`, null);
    return Response.json({ ok: true });
  }
  if (action === "payout") {
    const id = text(body?.id, 40);
    const p = (await query<{ name: string }>("select name from partners where id = $1", [id]))[0];
    if (!p) return fail(404, "Партнера не знайдено.");
    const res = await query<{ amount: string; currency: string }>("update partner_commissions set paid_out_at = now() where partner_id = $1 and paid_out_at is null returning amount, currency", [id]);
    if (!res.length) return fail(409, "Цьому партнеру зараз нічого не винні.");
    await audit(user, "partner_payout", p.name, res.map((r) => `${r.amount} ${r.currency}`).join(", "), null);
    return Response.json({ ok: true });
  }
  return fail(400, "Невідома дія.");
}

export const GET = route(handleGET);
export const PUT = route(handlePUT);
export const POST = route(handlePOST);
