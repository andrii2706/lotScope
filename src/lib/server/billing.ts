import type pg from "pg";
import { audit } from "./audit.ts";
import { isAdminEmail, newId } from "./auth.ts";
import { query, tx } from "./db.ts";
import { notifyUser } from "./notify.ts";
import {
  CONTRACT,
  applyPlanPayment,
  blockReason,
  commissionOf,
  cycleOf,
  extendBy,
  normalizeBillingConfig,
  normalizeSubscription,
  SEAT_ROLES,
  seatsLeft,
  staleOrder,
  subscriptionState,
  takesSeat,
  usageSource,
  withinReferral,
} from "../shared/billing.ts";
import { langOf, t, withLang } from "../shared/i18n.ts";
import { normalizeReferralState } from "../shared/partners.ts";
import type { CurrentUser } from "@/types/auth";
import type { BillingConfig, BillingOrder, BillingStatus, BillingUsage, CarsItem, CarsStatus, OrderKind, PackItem, PlanItem, Subscription } from "@/types/billing";

type Db = Pick<pg.PoolClient, "query">;

const pool: Db = { query: (async (sql: string, params?: unknown[]) => ({ rows: await query(sql, params) })) as unknown as Db["query"] };

export const tzOf = (market: unknown) => (market === "pl" ? "Europe/Warsaw" : "Europe/Kyiv");

const MONTH_START = "date_trunc('month', now() at time zone $2) at time zone $2";

async function companyMarket(companyId: string, db: Db = pool): Promise<"ua" | "pl"> {
  const r = (await db.query<{ market: string | null }>("select settings->>'market' as market from companies where id = $1", [companyId])).rows[0];
  return r?.market === "pl" ? "pl" : "ua";
}

export async function carsOverdue(companyId: string, db: Db = pool): Promise<boolean> {
  return (await db.query("select 1 from car_bills where company_id = $1 and paid_at is null and due_at < now() limit 1", [companyId])).rows.length > 0;
}

const EPOCH = "1970-01-01T00:00:00Z";

async function carsUsed(companyId: string, tz: string, anchor: string | null, db: Db = pool): Promise<number> {
  const r = (await db.query<{ n: string }>(`select count(*) as n from analysis_usage where company_id = $1 and source = 'plan' and created_at >= greatest(${MONTH_START}, $3::timestamptz)`, [companyId, tz, anchor ?? EPOCH])).rows[0];
  return Number(r?.n ?? 0);
}

export const CARS_SQL = `select c.id, c.name, c.outcome->>'car' as car, c.outcome->>'at' as at, coalesce(u.name, '') as owner
  from clients c left join users u on u.id = c.owner_id
  where c.company_id = $1 and c.status in ('bought', 'delivered') and c.outcome->>'kind' = 'bought'
    and to_char((c.outcome->>'at')::timestamptz at time zone $2, 'YYYY-MM') <= $3
    and (c.outcome->>'at')::timestamptz >= $4::timestamptz
    and not exists (select 1 from car_bills b cross join lateral jsonb_array_elements(b.items) e where b.company_id = $1 and e->>'clientId' = c.id::text)
  order by (c.outcome->>'at')::timestamptz desc`;

async function carsStatus(companyId: string, sub: Subscription, config: BillingConfig, now: Date): Promise<{ status: CarsStatus; usage: BillingUsage }> {
  const market = await companyMarket(companyId);
  const tz = tzOf(market);
  const month = (await query<{ m: string; start: Date; end: Date }>(`select to_char(now() at time zone $1, 'YYYY-MM') as m, date_trunc('month', now() at time zone $1) at time zone $1 as start, (date_trunc('month', now() at time zone $1) + interval '1 month') at time zone $1 as end`, [tz]))[0];
  const [count, used, pack, due] = await Promise.all([
    query<{ n: string }>(`select count(*) as n from (${CARS_SQL}) x`, [companyId, tz, month.m, sub.anchor ?? EPOCH]).then((r) => Number(r[0]?.n ?? 0)),
    carsUsed(companyId, tz, sub.anchor),
    query<{ n: string }>("select coalesce(sum(delta), 0) as n from analysis_credits where company_id = $1", [companyId]).then((r) => Math.max(0, Number(r[0]?.n ?? 0))),
    query<{ month: string; due_at: Date; amount: string }>("select month, due_at, amount from car_bills where company_id = $1 and paid_at is null order by month limit 1", [companyId]).then((r) => r[0] ?? null),
  ]);
  const overdue = Boolean(due && due.due_at.getTime() < now.getTime());
  const pl = market === "pl";
  return {
    status: { unit: pl ? config.perCar.pln : config.perCar.usd, currency: pl ? "PLN" : "USD", month: month.m, count, overdue, due: due ? { month: due.month, dueAt: due.due_at.toISOString(), amount: Number(due.amount) } : null },
    usage: { allowance: sub.cap, used, left: Math.max(0, sub.cap - used), pack, cycleStart: month.start.toISOString(), cycleEnd: month.end.toISOString() },
  };
}

const CONFIG_KEY = "billing";

export async function billingConfig(): Promise<BillingConfig> {
  const rows = await query<{ value: unknown }>("select value from app_settings where key = $1", [CONFIG_KEY]).catch(() => []);
  return normalizeBillingConfig(rows[0]?.value);
}

export async function saveBillingConfig(config: BillingConfig): Promise<void> {
  await query(
    `insert into app_settings (key, value, updated_at) values ($1, $2::jsonb, now())
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [CONFIG_KEY, JSON.stringify(config)],
  );
}

interface CompanyRow {
  kind: string;
  subscription: unknown;
}

export async function companySubscription(companyId: string, client?: pg.PoolClient): Promise<Subscription> {
  const sql = "select kind, subscription from companies where id = $1";
  const rows = client ? (await client.query<CompanyRow>(sql, [companyId])).rows : await query<CompanyRow>(sql, [companyId]);
  const row = rows[0];
  if (!row || row.kind !== "team") return CONTRACT;
  return normalizeSubscription(row.subscription);
}

export async function setSubscription(companyId: string, sub: Subscription, client?: pg.PoolClient): Promise<void> {
  const sql = "update companies set subscription = $2::jsonb where id = $1";
  if (client) await client.query(sql, [companyId, JSON.stringify(sub)]);
  else await query(sql, [companyId, JSON.stringify(sub)]);
}

async function usageOf(companyId: string, sub: Subscription, allowance: number, now: Date): Promise<BillingUsage> {
  const cycle = sub.anchor ? cycleOf(sub.anchor, now) : { start: now.toISOString(), end: now.toISOString() };
  const rows = await query<{ used: string; pack: string }>(
    `select (select count(*) from analysis_usage where company_id = $1 and source = 'plan' and created_at >= $2) as used,
            (select coalesce(sum(delta), 0) from analysis_credits where company_id = $1) as pack`,
    [companyId, cycle.start],
  );
  const used = Number(rows[0]?.used ?? 0);
  const pack = Math.max(0, Number(rows[0]?.pack ?? 0));
  const active = sub.mode === "plan" && subscriptionState(sub, now).active;
  const left = active ? Math.max(0, allowance - used) : 0;
  return { allowance: active ? allowance : 0, used, left, pack, cycleStart: cycle.start, cycleEnd: cycle.end };
}

export async function activeManagers(companyId: string): Promise<number> {
  const rows = await query<{ n: string }>(
    `select (select count(*) from users where company_id = $1 and role = any($2) and active)
          + (select count(*) from invites where company_id = $1 and role = any($2) and used_at is null and expires_at > now()) as n`,
    [companyId, [...SEAT_ROLES]],
  );
  return Number(rows[0]?.n ?? 0);
}

export async function billingStatus(companyId: string, now = new Date()): Promise<BillingStatus> {
  const sub = await companySubscription(companyId);
  const managers = sub.mode === "contract" ? 0 : await activeManagers(companyId);
  if (sub.mode === "contract") {
    return { mode: "contract", planName: "", seats: 0, period: "month", until: null, active: true, expiring: false, blocked: null, usage: null, managers, cars: null };
  }
  const config = await billingConfig();
  if (sub.mode === "cars") {
    const { status, usage } = await carsStatus(companyId, sub, config, now);
    return { mode: "cars", planName: "", seats: 0, period: "month", until: null, active: true, expiring: false, blocked: blockReason(sub, now, usage.left, usage.pack, status.overdue), usage, managers, cars: status };
  }
  const plan = config.plans.find((p) => p.id === sub.planId);
  const usage = await usageOf(companyId, sub, (plan?.analyses ?? 0) * sub.seats, now);
  const state = subscriptionState(sub, now);
  return {
    mode: sub.mode,
    planName: plan?.name ?? "",
    seats: sub.seats,
    period: sub.period,
    until: sub.until,
    active: state.active,
    expiring: state.expiring,
    blocked: blockReason(sub, now, usage.left, usage.pack),
    usage,
    managers,
    cars: null,
  };
}

export const BLOCK_MESSAGE = "Нові аналізи для компанії зараз недоступні: закінчились аналізи або не оплачено рахунок. Адміністратор може це виправити на сторінці «Оплата».";

export interface Reservation {
  blocked: boolean;
  usageId: string | null;
}

export async function reserveAnalysis(user: CurrentUser): Promise<Reservation> {
  if (user.role === "superadmin" || user.companyKind !== "team") return { blocked: false, usageId: null };
  const result = await tx(async (c): Promise<Reservation> => {
    await c.query("select id from companies where id = $1 for update", [user.companyId]);
    const sub = await companySubscription(user.companyId, c);
    if (sub.mode === "contract") return { blocked: false, usageId: null };
    const now = new Date();
    const pack = Number((await c.query<{ n: string }>("select coalesce(sum(delta), 0) as n from analysis_credits where company_id = $1", [user.companyId])).rows[0]?.n ?? 0);
    let left = 0;
    let overdue = false;
    if (sub.mode === "cars") {
      overdue = await carsOverdue(user.companyId, c);
      left = Math.max(0, sub.cap - (await carsUsed(user.companyId, tzOf(user.market), sub.anchor, c)));
    } else {
      const config = await billingConfig();
      const plan = config.plans.find((p) => p.id === sub.planId);
      const allowance = (plan?.analyses ?? 0) * sub.seats;
      const cycle = sub.anchor ? cycleOf(sub.anchor, now) : null;
      const used = cycle ? Number((await c.query<{ n: string }>("select count(*) as n from analysis_usage where company_id = $1 and source = 'plan' and created_at >= $2", [user.companyId, cycle.start])).rows[0]?.n ?? 0) : 0;
      left = Math.max(0, allowance - used);
    }
    const source = usageSource(sub, now, left, pack, overdue);
    if (!source) return { blocked: true, usageId: null };
    const id = (await c.query<{ id: string }>("insert into analysis_usage (company_id, user_id, source) values ($1, $2, $3) returning id::text", [user.companyId, user.id, source])).rows[0].id;
    if (source === "pack") await c.query("insert into analysis_credits (company_id, delta, reason, user_id, note) values ($1, -1, 'usage', $2, $3)", [user.companyId, user.id, `usage:${id}`]);
    return { blocked: false, usageId: id };
  });
  if (result.blocked) await remindAdmins(user.companyId, user.name).catch((e) => console.error("[billing] remind", e));
  return result;
}

export async function releaseAnalysis(usageId: string | null): Promise<void> {
  if (!usageId) return;
  await tx(async (c) => {
    await c.query("delete from analysis_credits where reason = 'usage' and note = $1", [`usage:${usageId}`]);
    await c.query("delete from analysis_usage where id = $1::bigint", [usageId]);
  });
}

export async function attachUsage(usageId: string | null, reportId: string): Promise<void> {
  if (usageId) await query("update analysis_usage set report_id = $2 where id = $1::bigint", [usageId, reportId]);
}

export async function remindAdmins(companyId: string, from: string): Promise<boolean> {
  const fresh = await query("select 1 from audit_log where company_id = $1 and action = 'billing_remind' and created_at > now() - interval '1 day' limit 1", [companyId]);
  if (fresh.length) return false;
  const admins = await query<{ id: string; market: string | null }>(
    "select u.id, c.settings->>'market' as market from users u join companies c on c.id = u.company_id where u.company_id = $1 and u.role = 'admin' and u.active",
    [companyId],
  );
  await audit(null, "billing_remind", from, "", companyId);
  await Promise.allSettled(
    admins.map((a) =>
      notifyUser(a.id, withLang(langOf(a.market), () => ({ title: t("Аналізи закінчились"), body: t("{v0} не може зробити новий аналіз. Перевірте оплату на сторінці «Оплата».", { v0: from }), url: "/billing" }))),
    ),
  );
  return true;
}

export async function seatCheck(companyId: string, role: string, reinviteEmail = ""): Promise<string | null> {
  if (!takesSeat(role)) return null;
  const sub = await companySubscription(companyId);
  if (sub.mode !== "plan") return null;
  const replaced = reinviteEmail
    ? (await query("select 1 from invites where company_id = $1 and role = any($3) and used_at is null and expires_at > now() and lower(email) = $2 limit 1", [companyId, reinviteEmail, [...SEAT_ROLES]])).length
    : 0;
  return seatsLeft(sub, (await activeManagers(companyId)) - replaced) > 0 ? null : "Усі місця в тарифі зайняті: місце займає кожен менеджер і керівник команди. Адміністратор може додати місця на сторінці «Оплата».";
}

interface OrderRow {
  id: string;
  company_id: string;
  kind: OrderKind;
  item: Record<string, unknown>;
  title: string;
  amount: string;
  currency: string;
  provider: BillingOrder["provider"];
  status: BillingOrder["status"];
  number: string | null;
  error: string;
  created_at: Date;
  paid_at: Date | null;
  company_name?: string;
  user_id: string | null;
}

export const ORDER_COLUMNS = "o.id, o.company_id, o.kind, o.item, o.title, o.amount, o.currency, o.provider, o.status, o.number, o.error, o.created_at, o.paid_at, o.user_id";

export function toOrder(r: OrderRow): BillingOrder {
  return {
    id: r.id,
    number: r.number ?? "",
    kind: r.kind,
    title: r.title,
    amount: Number(r.amount),
    currency: r.currency,
    provider: r.provider,
    status: r.status,
    error: r.error,
    createdAt: r.created_at.toISOString(),
    paidAt: r.paid_at ? r.paid_at.toISOString() : null,
    ...(r.company_name !== undefined ? { companyName: r.company_name } : {}),
  };
}

export async function orderRow(id: string): Promise<OrderRow | null> {
  const rows = await query<OrderRow>(`select ${ORDER_COLUMNS}, c.name as company_name from billing_orders o join companies c on c.id = o.company_id where o.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function createOrder(opts: {
  companyId: string;
  userId: string | null;
  kind: OrderKind;
  item: PlanItem | PackItem | CarsItem | Record<string, unknown>;
  title: string;
  amount: number;
  currency: string;
  provider: BillingOrder["provider"];
  buyer?: { name: string; code: string };
}): Promise<OrderRow> {
  const id = `ls${newId()}`;
  const rows = await query<OrderRow>(
    `insert into billing_orders (id, company_id, user_id, kind, item, title, amount, currency, provider, buyer, number)
     values ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10::jsonb,
             case when $9 = 'invoice' then 'LS-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('billing_invoice_seq')::text, 4, '0') end)
     returning ${ORDER_COLUMNS.replace(/o\./g, "")}`,
    [id, opts.companyId, opts.userId, opts.kind, JSON.stringify(opts.item), opts.title, opts.amount, opts.currency, opts.provider, JSON.stringify(opts.buyer ?? {})],
  );
  return rows[0];
}

export type FulfilHook = (order: BillingOrder & { companyId: string; item: Record<string, unknown> }) => Promise<void>;

const hooks: Partial<Record<OrderKind, FulfilHook>> = {};

export function onOrderPaid(kind: OrderKind, hook: FulfilHook) {
  hooks[kind] = hook;
}

export type PaidResult = "paid" | "closed" | "mismatch" | "stale";

export async function superadmins(): Promise<string[]> {
  const rows = await query<{ id: string; email: string }>("select id, email from users where active");
  return rows.filter((r) => isAdminEmail(r.email)).map((r) => r.id);
}

async function flagOrder(id: string, problem: string, row: OrderRow | undefined) {
  console.error("[billing]", problem, id);
  await audit(null, "billing_problem", row?.title ?? id, `${problem} ${id}`, row?.company_id ?? null);
  for (const admin of await superadmins()) {
    await notifyUser(admin, withLang("uk", () => ({ title: t("Платіж потребує перевірки"), body: row?.title ?? id, url: "/admin" }))).catch(() => undefined);
  }
}

interface Bonus {
  to: string;
  months: number;
  auto: boolean;
  from: string;
}

async function referralAfterPaid(c: pg.PoolClient, row: OrderRow, now: Date): Promise<Bonus | null> {
  if (!row.company_id || row.kind === "guest") return null;
  const company = (await c.query<{ name: string; referral: unknown }>("select name, referral from companies where id = $1 for update", [row.company_id])).rows[0];
  const ref = normalizeReferralState(company?.referral);
  if (!company || !ref) return null;
  let changed = false;
  let bonus: Bonus | null = null;
  if (row.kind === "plan" && Number((row.item as unknown as PlanItem).discount) > 0 && !ref.discountUsed) {
    ref.discountUsed = true;
    changed = true;
  }
  if (ref.kind === "company" && !ref.bonus && ref.bonusMonths > 0 && ref.id !== row.company_id) {
    await c.query("select id from companies where id = $1 for update", [ref.id]);
    const next = extendBy(await companySubscription(ref.id, c), ref.bonusMonths, now);
    if (next) await setSubscription(ref.id, next, c);
    ref.bonus = next ? "auto" : "manual";
    bonus = { to: ref.id, months: ref.bonusMonths, auto: Boolean(next), from: company.name };
    changed = true;
  }
  if (ref.kind === "partner" && ref.commissionPct > 0 && withinReferral(ref.at, ref.months, now)) {
    await c.query(
      `insert into partner_commissions (order_id, partner_id, company_id, amount, currency)
       select $1, $2, $3, $4, $5 where exists (select 1 from partners where id = $2) on conflict do nothing`,
      [row.id, ref.id, row.company_id, commissionOf(Number(row.amount), ref.commissionPct), row.currency],
    );
  }
  if (changed) await c.query("update companies set referral = $2::jsonb where id = $1", [row.company_id, JSON.stringify(ref)]);
  return bonus;
}

async function announceBonus(bonus: Bonus) {
  const target = (await query<{ name: string; market: string | null }>("select name, settings->>'market' as market from companies where id = $1", [bonus.to]))[0];
  await audit(null, "referral_bonus", target?.name ?? bonus.to, `${bonus.from} · +${bonus.months} ${bonus.auto ? "auto" : "manual"}`, bonus.to);
  if (bonus.auto) {
    const admins = await query<{ id: string }>("select id from users where company_id = $1 and role = 'admin' and active", [bonus.to]);
    for (const a of admins) {
      await notifyUser(a.id, withLang(langOf(target?.market), () => ({ title: t("Подарунок за рекомендацію"), body: t("{v0} оплатила LotScope. Ваш тариф продовжено на {v1} міс.", { v0: bonus.from, v1: bonus.months }), url: "/billing" }))).catch(() => undefined);
    }
    return;
  }
  for (const admin of await superadmins()) {
    await notifyUser(admin, withLang("uk", () => ({ title: t("Подарунок за рекомендацію треба нарахувати вручну"), body: t("{v0} отримує {v1} міс. за {v2}: компанія не на тарифі.", { v0: target?.name ?? bonus.to, v1: bonus.months, v2: bonus.from }), url: "/admin?tab=partners" }))).catch(() => undefined);
  }
}

export async function markOrderPaid(id: string, opts: { amount?: number; currency?: string; ref?: string; by: string; manual?: boolean }): Promise<PaidResult> {
  let problem = "";
  let warning = "";
  let bonus: Bonus | null = null;
  let seen: OrderRow | undefined;
  const paid = await tx(async (c) => {
    const row = (await c.query<OrderRow>(`select ${ORDER_COLUMNS} from billing_orders o where o.id = $1 for update`, [id])).rows[0];
    seen = row;
    if (!row || row.status === "paid") return null;
    if (row.status === "cancelled") {
      if (!opts.manual) problem = "paid_after_cancel";
      return null;
    }
    if (opts.amount !== undefined && (Math.abs(opts.amount - Number(row.amount)) > 0.01 || (opts.currency && opts.currency.toUpperCase() !== row.currency))) {
      await c.query("update billing_orders set status = 'failed', error = $2 where id = $1", [id, "amount_mismatch"]);
      problem = "amount_mismatch";
      return null;
    }
    if (row.kind === "plan") {
      await c.query("select id from companies where id = $1 for update", [row.company_id]);
      const sub = await companySubscription(row.company_id, c);
      const item = row.item as unknown as PlanItem;
      const discountGone = Number(item.discount) > 0 && Boolean(normalizeReferralState((await c.query<{ referral: unknown }>("select referral from companies where id = $1", [row.company_id])).rows[0]?.referral)?.discountUsed);
      if (sub.mode === "cars" || discountGone || staleOrder(item, sub, row.created_at, new Date())) {
        await c.query("update billing_orders set status = 'failed', error = 'stale_plan' where id = $1", [id]);
        problem = "stale_plan";
        return null;
      }
      const next = applyPlanPayment(sub, { planId: item.planId, seats: item.seats, period: item.period === "year" ? "year" : "month" }, { amount: Number(item.baseAmount) || 0, currency: String(item.baseCurrency || "") }, new Date());
      await setSubscription(row.company_id, next, c);
    }
    await c.query("update billing_orders set status = 'paid', paid_at = now(), paid_by = $2, provider_ref = coalesce(nullif($3, ''), provider_ref), error = '' where id = $1", [id, opts.by, opts.ref ?? ""]);
    if (row.kind === "pack") {
      const analyses = Math.max(0, Math.floor(Number((row.item as unknown as PackItem).analyses) || 0));
      await c.query("insert into analysis_credits (company_id, delta, reason, order_id, note) values ($1, $2, 'pack', $3, $4) on conflict do nothing", [row.company_id, analyses, id, row.title]);
    }
    if (row.kind === "cars") {
      const item = row.item as unknown as CarsItem;
      const done = await c.query("update car_bills set paid_at = now(), order_id = $2 where id::text = $1 and company_id = $3 and paid_at is null", [String(item.billId), id, row.company_id]);
      if (!done.rowCount) warning = "cars_paid_twice";
    }
    bonus = await referralAfterPaid(c, row, new Date());
    return row;
  });
  if (warning) await flagOrder(id, warning, seen);
  if (bonus) await announceBonus(bonus).catch((e) => console.error("[billing] bonus", e));
  if (problem) {
    if (!opts.manual) await flagOrder(id, problem, seen);
    return problem === "stale_plan" ? "stale" : problem === "amount_mismatch" ? "mismatch" : "closed";
  }
  if (!paid) return "closed";
  const hook = hooks[paid.kind];
  if (hook) await hook({ ...toOrder({ ...paid, status: "paid" }), companyId: paid.company_id, item: paid.item }).catch((e) => console.error("[billing] hook", paid.id, e));
  if (paid.kind !== "guest" && paid.user_id) {
    const market = (await query<{ market: string | null }>("select settings->>'market' as market from companies where id = $1", [paid.company_id]))[0]?.market;
    await notifyUser(paid.user_id, withLang(langOf(market), () => ({ title: t("Оплату отримано"), body: paid.title, url: "/billing" }))).catch(() => undefined);
  }
  return "paid";
}

export async function markOrderFailed(id: string, error: string): Promise<void> {
  await query("update billing_orders set status = 'failed', error = $2 where id = $1 and status = 'pending'", [id, error.slice(0, 200)]);
}
