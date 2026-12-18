import { audit } from "@/lib/server/audit";
import { billingConfig, billingStatus, companySubscription, setSubscription } from "@/lib/server/billing";
import { query } from "@/lib/server/db";
import { fail, readJson, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { requireSuperadmin } from "@/lib/server/superadmin";
import { billsOf, closeCarBills } from "@/lib/server/carBills";
import { CONTRACT, MAX_CREDITS, normalizeSubscription } from "@/lib/shared/billing";
import type { CompanyBilling } from "@/types/billing";

type Ctx = { params: Promise<{ id: string }> };

async function company(ctx: Ctx) {
  const id = text((await ctx.params).id, 40);
  return (await query<{ id: string; name: string; kind: string }>("select id, name, kind from companies where id = $1", [id]))[0] ?? null;
}

async function handleGET(_request: Request, ctx: Ctx) {
  const user = await requireSuperadmin();
  if (user instanceof Response) return user;
  const c = await company(ctx);
  if (!c) return fail(404, "Компанію не знайдено.");
  const credits = await query<{ delta: number; reason: string; note: string; created_at: Date }>(
    "select delta, reason, note, created_at from analysis_credits where company_id = $1 and reason <> 'usage' order by created_at desc limit 20",
    [c.id],
  );
  const data: CompanyBilling = {
    subscription: await companySubscription(c.id),
    status: await billingStatus(c.id),
    plans: (await billingConfig()).plans,
    credits: credits.map((r) => ({ delta: r.delta, reason: r.reason, note: r.note, createdAt: r.created_at.toISOString() })),
    bills: await billsOf(c.id, 6),
  };
  return Response.json(data);
}

async function handlePUT(request: Request, ctx: Ctx) {
  const user = await requireSuperadmin();
  if (user instanceof Response) return user;
  const c = await company(ctx);
  if (!c || c.kind !== "team") return fail(404, "Компанію не знайдено.");
  const body = await readJson<{ subscription?: Record<string, unknown> }>(request);
  const raw = body?.subscription ?? {};
  const before = await companySubscription(c.id);
  let next = normalizeSubscription({ ...before, ...raw, paid: before.paid });
  if (next.mode === "plan") {
    const plans = (await billingConfig()).plans;
    if (!plans.some((p) => p.id === next.planId)) return fail(400, "Оберіть тариф.");
    if (!next.until) return fail(400, "Вкажіть, до якої дати діє тариф.");
    next = { ...next, anchor: before.mode === "plan" && before.anchor ? before.anchor : new Date().toISOString() };
  }
  if (next.mode === "cars") {
    if (!(next.cap > 0)) return fail(400, "Вкажіть ліміт аналізів на місяць.");
    next = { ...next, planId: "", seats: 0, until: null, anchor: next.anchor ?? new Date().toISOString() };
  }
  if (next.mode === "contract") next = CONTRACT;
  if (before.mode === "cars" && next.mode !== "cars") await closeCarBills(c.id);
  await setSubscription(c.id, next);
  await audit(user, "company_billing", c.name, `${before.mode} → ${next.mode}${next.mode === "plan" ? ` ${next.planId} ×${next.seats} ${next.until?.slice(0, 10)}` : next.mode === "cars" ? ` ${next.cap} ${next.anchor?.slice(0, 10)}` : ""}`, c.id);
  return Response.json({ subscription: next });
}

async function handlePOST(request: Request, ctx: Ctx) {
  const user = await requireSuperadmin();
  if (user instanceof Response) return user;
  const c = await company(ctx);
  if (!c || c.kind !== "team") return fail(404, "Компанію не знайдено.");
  const body = await readJson<{ credits?: unknown; note?: unknown }>(request);
  const delta = Math.trunc(Number(body?.credits));
  const note = text(body?.note, 200);
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > MAX_CREDITS) return fail(400, "Вкажіть кількість аналізів.");
  if (!note) return fail(400, "Вкажіть причину.");
  await query("insert into analysis_credits (company_id, delta, reason, note, user_id) values ($1, $2, 'manual', $3, null)", [c.id, delta, note]);
  await audit(user, "company_credits", c.name, `${delta > 0 ? "+" : ""}${delta}: ${note}`, c.id);
  return Response.json({ ok: true });
}

export const GET = route(handleGET);
export const PUT = route(handlePUT);
export const POST = route(handlePOST);
