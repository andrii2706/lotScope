import { auctionConfigured, callProvider } from "./provider.ts";
import { query } from "./db.ts";
import { activeFrom, filterLots, listFrom } from "../shared/search.ts";
import { normalizeWish } from "../shared/clients.ts";
import { lotKey, wishFilters } from "../shared/matches.ts";
export { lotKey, wishFilters };
import type { ActiveLot } from "@/types/auction";
import type { ClientWish } from "@/types/clients";

export const MATCHES_PER_CLIENT = 6;
const OPEN = ["new", "searching", "options"];

export async function lotsForWish(wish: ClientWish): Promise<ActiveLot[]> {
  const f = wishFilters(wish);
  if (!f || !auctionConfigured()) return [];
  const params: Record<string, string | number> = { make: f.make, page: 1, per_page: 50 };
  if (f.yearFrom) params.year_from = f.yearFrom;
  if (f.yearTo) params.year_to = f.yearTo;
  let raw = f.model ? await callProvider("/api/v2/get-active-lots", { ...params, model: f.model }) : null;
  if (!raw || listFrom(raw).length === 0) raw = await callProvider("/api/v2/get-active-lots", params);
  const now = Date.now();
  return filterLots(activeFrom(raw), f, Boolean(f.model))
    .filter((l) => l.lotNumber && (!l.auctionDate || Date.parse(l.auctionDate) > now - 3600_000))
    .sort((a, b) => (Date.parse(a.auctionDate) || Infinity) - (Date.parse(b.auctionDate) || Infinity))
    .slice(0, MATCHES_PER_CLIENT);
}

export async function refreshClientMatches(clientId: string, wishRaw: unknown): Promise<number> {
  const lots = await lotsForWish(normalizeWish(wishRaw));
  let added = 0;
  for (const lot of lots) {
    const rows = await query<{ inserted: boolean }>(
      "insert into client_matches (client_id, lot_key, lot) values ($1, $2, $3::jsonb) on conflict (client_id, lot_key) do update set lot = excluded.lot returning (xmax = 0) as inserted",
      [clientId, lotKey(lot), JSON.stringify({ ...lot, vin: "" })],
    );
    if (rows[0]?.inserted) added += 1;
  }
  await query("delete from client_matches where client_id = $1 and created_at < now() - interval '14 days'", [clientId]);
  return added;
}

export async function refreshAllMatches(limit = 200): Promise<{ clients: number; added: number }> {
  if (!auctionConfigured()) return { clients: 0, added: 0 };
  const clients = await query<{ id: string; wish: unknown }>(
    `select c.id, c.wish from clients c join companies co on co.id = c.company_id
      where c.status = any($1) and not co.suspended and coalesce(c.wish->>'cars', '') <> ''
      order by c.updated_at desc limit $2`,
    [OPEN, limit],
  );
  let added = 0;
  for (const c of clients) {
    try {
      added += await refreshClientMatches(c.id, c.wish);
    } catch (error) {
      console.error("[matches]", c.id, error instanceof Error ? error.message : error);
    }
  }
  return { clients: clients.length, added };
}

export interface MatchRow {
  lot: ActiveLot;
  seen: boolean;
  createdAt: string;
}

export async function clientMatches(clientId: string): Promise<MatchRow[]> {
  const rows = await query<{ lot: ActiveLot; seen: boolean; created_at: Date }>(
    "select lot, seen, created_at from client_matches where client_id = $1 order by seen, created_at desc limit 24",
    [clientId],
  );
  return rows.map((r) => ({ lot: r.lot, seen: r.seen, createdAt: r.created_at.toISOString() }));
}
