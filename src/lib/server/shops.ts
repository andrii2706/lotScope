import { createHash, randomBytes } from "node:crypto";
import { query } from "./db.ts";
import { SHOP_LINK_DAYS, SHOP_TOKEN_RE } from "../shared/shops.ts";
import type { RepairShop, RepairShopInput, ShopQuote, ShopRequestView, ShopSnapshot, ShopSpec } from "@/types/shops";

const sha = (v: string) => createHash("sha256").update(v).digest("hex");

interface ShopRow {
  id: string;
  name: string;
  city: string;
  phone: string;
  contact: string;
  email: string;
  specs: string[];
  rate: string | null;
  price_level: RepairShop["priceLevel"];
  rating: number;
  note: string;
  active: boolean;
  quotes: number;
}

const SHOP_COLUMNS = `s.id, s.name, s.city, s.phone, s.contact, s.email, s.specs, s.rate, s.price_level, s.rating, s.note, s.active,
  (select count(*) from shop_requests q where q.shop_id = s.id and q.quote is not null)::int as quotes`;

const toShop = (r: ShopRow): RepairShop => ({
  id: r.id,
  name: r.name,
  city: r.city,
  phone: r.phone,
  contact: r.contact,
  email: r.email,
  specs: r.specs as ShopSpec[],
  rate: r.rate == null ? null : Number(r.rate),
  priceLevel: r.price_level,
  rating: r.rating,
  note: r.note,
  active: r.active,
  quotes: r.quotes,
});

export async function listShops(companyId: string): Promise<RepairShop[]> {
  const rows = await query<ShopRow>(`select ${SHOP_COLUMNS} from repair_shops s where s.company_id = $1 order by s.active desc, s.name`, [companyId]);
  return rows.map(toShop);
}

export async function countShops(companyId: string): Promise<number> {
  const rows = await query<{ n: number }>("select count(*)::int as n from repair_shops where company_id = $1", [companyId]);
  return rows[0]?.n ?? 0;
}

export async function insertShop(companyId: string, s: RepairShopInput): Promise<RepairShop> {
  const id = `s${randomBytes(8).toString("hex")}`;
  await query(
    `insert into repair_shops (id, company_id, name, city, phone, contact, email, specs, rate, price_level, rating, note, active)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
    [id, companyId, s.name, s.city, s.phone, s.contact, s.email, s.specs, s.rate, s.priceLevel, s.rating, s.note, s.active],
  );
  return { ...s, id, quotes: 0 };
}

export async function updateShop(companyId: string, id: string, s: RepairShopInput): Promise<boolean> {
  const rows = await query(
    `update repair_shops set name = $3, city = $4, phone = $5, contact = $6, email = $7, specs = $8, rate = $9, price_level = $10, rating = $11, note = $12, active = $13
      where id = $1 and company_id = $2 returning id`,
    [id, companyId, s.name, s.city, s.phone, s.contact, s.email, s.specs, s.rate, s.priceLevel, s.rating, s.note, s.active],
  );
  return rows.length > 0;
}

export async function deleteShop(companyId: string, id: string): Promise<string | null> {
  const rows = await query<{ name: string }>("delete from repair_shops where id = $1 and company_id = $2 returning name", [id, companyId]);
  return rows[0]?.name ?? null;
}

interface RequestRow {
  id: string;
  shop_id: string | null;
  shop: ShopSnapshot;
  created_at: string;
  expires_at: string;
  expired: boolean;
  quote: ShopQuote | null;
}

const toRequest = (r: RequestRow): ShopRequestView => ({
  id: r.id,
  shopId: r.shop_id,
  shop: r.shop,
  createdAt: new Date(r.created_at).toISOString(),
  expiresAt: new Date(r.expires_at).toISOString(),
  expired: r.expired,
  quote: r.quote,
});

export async function reportRequests(reportId: string): Promise<ShopRequestView[]> {
  const rows = await query<RequestRow>(
    "select id, shop_id, shop, created_at, expires_at, expires_at < now() as expired, quote from shop_requests where report_id = $1 order by created_at desc",
    [reportId],
  );
  return rows.map(toRequest);
}

export async function createShopRequest(opts: { companyId: string; reportId: string; shop: RepairShop; createdBy: string }): Promise<{ token: string; request: ShopRequestView }> {
  const token = randomBytes(24).toString("base64url");
  const snapshot: ShopSnapshot = { name: opts.shop.name, city: opts.shop.city, phone: opts.shop.phone };
  const rows = await query<RequestRow>(
    `insert into shop_requests (id, company_id, report_id, shop_id, shop, token_hash, created_by, expires_at)
     values ($1, $2, $3, $4, $5, $6, $7, now() + make_interval(days => $8))
     on conflict (report_id, shop_id) where shop_id is not null
     do update set shop = excluded.shop, token_hash = excluded.token_hash, created_by = excluded.created_by, created_at = now(), expires_at = excluded.expires_at
     returning id, shop_id, shop, created_at, expires_at, false as expired, quote`,
    [`q${randomBytes(8).toString("hex")}`, opts.companyId, opts.reportId, opts.shop.id, JSON.stringify(snapshot), sha(token), opts.createdBy, SHOP_LINK_DAYS],
  );
  return { token, request: toRequest(rows[0]) };
}

export interface ShopLink {
  id: string;
  company_id: string;
  report_id: string;
  shop: ShopSnapshot;
  created_by: string | null;
  expires_at: string;
  expired: boolean;
  quote: ShopQuote | null;
}

export async function findShopLink(token: string): Promise<ShopLink | null> {
  if (!SHOP_TOKEN_RE.test(token)) return null;
  const rows = await query<ShopLink>(
    `select q.id, q.company_id, q.report_id, q.shop, q.created_by, q.expires_at, (q.expires_at < now()) as expired, q.quote
       from shop_requests q join companies c on c.id = q.company_id join repair_shops s on s.id = q.shop_id and s.company_id = q.company_id
      where q.token_hash = $1 and not c.suspended and s.active`,
    [sha(token)],
  );
  return rows[0] ?? null;
}

export async function saveQuote(id: string, quote: ShopQuote): Promise<boolean> {
  const rows = await query("update shop_requests set quote = $2 where id = $1 and expires_at >= now() returning id", [id, JSON.stringify(quote)]);
  return rows.length > 0;
}
