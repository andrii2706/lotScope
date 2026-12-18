import { audit } from "./audit.ts";
import { billingConfig, CARS_SQL, superadmins, tzOf } from "./billing.ts";
import { query } from "./db.ts";
import { notifyUser } from "./notify.ts";
import { carsAmount, fmtMoney, monthLabel, monthsToBill, normalizeSubscription } from "../shared/billing.ts";
import { fmtNum, langOf, t, withLang } from "../shared/i18n.ts";
import type { CarBill, CarBillItem } from "@/types/billing";

interface BillRow {
  id: string;
  month: string;
  cars: number;
  unit: string;
  amount: string;
  currency: string;
  items: CarBillItem[];
  due_at: Date;
  paid_at: Date | null;
  company_name?: string;
}

export const BILL_COLUMNS = "b.id::text, b.month, b.cars, b.unit, b.amount, b.currency, b.items, b.due_at, b.paid_at";

export function toBill(r: BillRow): CarBill {
  return {
    id: r.id,
    month: r.month,
    cars: r.cars,
    unit: Number(r.unit),
    amount: Number(r.amount),
    currency: r.currency,
    items: Array.isArray(r.items) ? r.items : [],
    dueAt: r.due_at.toISOString(),
    paidAt: r.paid_at ? r.paid_at.toISOString() : null,
    late: !r.paid_at && r.due_at.getTime() < Date.now(),
    ...(r.company_name !== undefined ? { companyName: r.company_name } : {}),
  };
}

export async function billsOf(companyId: string, limit = 12): Promise<CarBill[]> {
  const rows = await query<BillRow>(`select ${BILL_COLUMNS} from car_bills b where b.company_id = $1 order by b.month desc limit $2`, [companyId, limit]);
  return rows.map(toBill);
}

export async function carItems(companyId: string, tz: string, month: string, anchor: string): Promise<CarBillItem[]> {
  const rows = await query<{ id: string; name: string; car: string | null; at: string; owner: string }>(CARS_SQL, [companyId, tz, month, anchor]);
  return rows.map((r) => ({ clientId: r.id, client: r.name, car: r.car ?? "", owner: r.owner, at: r.at }));
}

interface CarsCompany {
  id: string;
  name: string;
  market: string | null;
  subscription: unknown;
  current: string;
  start: string | null;
}

const TZ_SQL = "case when settings->>'market' = 'pl' then 'Europe/Warsaw' else 'Europe/Kyiv' end";

const companiesSql = (through: "previous" | "current", where: string) =>
  `select id, name, settings->>'market' as market, subscription,
          to_char(now() at time zone ${TZ_SQL}${through === "current" ? " + interval '1 month'" : ""}, 'YYYY-MM') as current,
          to_char((subscription->>'anchor')::timestamptz at time zone ${TZ_SQL}, 'YYYY-MM') as start
     from companies where kind = 'team' and ${where}`;

type Config = Awaited<ReturnType<typeof billingConfig>>;

async function warnNoPrice(c: CarsCompany, month: string, cars: number) {
  console.error("[billing] no per-car price", c.id, month, cars);
  for (const admin of await superadmins()) {
    await notifyUser(admin, withLang("uk", () => ({ title: t("Не задано ціну за авто"), body: t("{v0}: {v1} авто за {v2} чекають рахунку. Вкажіть ціну в «Ціни» → «Оплата за авто».", { v0: c.name, v1: cars, v2: monthLabel(month) }), url: "/admin?tab=prices" }))).catch(() => undefined);
  }
}

async function billCompany(c: CarsCompany, config: Config): Promise<number> {
  const sub = normalizeSubscription(c.subscription);
  if (sub.mode !== "cars" || !c.start || !sub.anchor) return 0;
  const billed = new Set((await query<{ month: string }>("select month from car_bills where company_id = $1", [c.id])).map((r) => r.month));
  const pl = c.market === "pl";
  const unit = pl ? config.perCar.pln : config.perCar.usd;
  const currency = pl ? "PLN" : "USD";
  let created = 0;
  for (const month of monthsToBill(c.start, c.current, billed)) {
    const items = await carItems(c.id, tzOf(c.market), month, sub.anchor);
    if (items.length > 0 && !(unit > 0)) {
      await warnNoPrice(c, month, items.length);
      break;
    }
    const amount = carsAmount(items.length, unit);
    const free = !(amount > 0);
    const rows = await query<{ id: string }>(
      `insert into car_bills (company_id, month, cars, unit, amount, currency, items, due_at, paid_at)
       values ($1, $2, $3, $4, $5, $6, $7::jsonb, now() + make_interval(days => $8), case when $9 then now() end)
       on conflict (company_id, month) do nothing returning id::text`,
      [c.id, month, items.length, unit, amount, currency, JSON.stringify(items), config.perCar.dueDays, free],
    );
    if (!rows.length) continue;
    created++;
    await audit(null, "cars_bill", c.name, `${month}: ${items.length} × ${unit} ${currency}`, c.id);
    if (free) continue;
    const admins = await query<{ id: string }>("select id from users where company_id = $1 and role = 'admin' and active", [c.id]);
    for (const a of admins) {
      await notifyUser(
        a.id,
        withLang(langOf(c.market), () => ({
          title: t("Рахунок за куплені авто"),
          body: t("{v0}: {v1} авто, {v2}. Оплатіть протягом {v3} днів.", { v0: monthLabel(month), v1: items.length, v2: fmtMoney(amount, currency, (n, o) => fmtNum(n, o)), v3: config.perCar.dueDays }),
          url: "/billing",
        })),
      ).catch(() => undefined);
    }
  }
  return created;
}

export async function createCarBills(): Promise<number> {
  const config = await billingConfig();
  const companies = await query<CarsCompany>(companiesSql("previous", "subscription->>'mode' = 'cars'"));
  let created = 0;
  for (const c of companies) {
    try {
      created += await billCompany(c, config);
    } catch (e) {
      console.error("[billing] car bills", c.id, e);
    }
  }
  return created;
}

export async function closeCarBills(companyId: string): Promise<number> {
  const config = await billingConfig();
  const c = (await query<CarsCompany>(companiesSql("current", "id = $1"), [companyId]))[0];
  return c ? billCompany(c, config) : 0;
}
