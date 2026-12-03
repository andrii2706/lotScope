import type { LostReason } from "@/types/clients";
import type { DealRow, LostRow, SalesMember, SalesTotals } from "@/types/sales";

type Counts = Record<"analyzed" | "offered" | "open" | "stale", Map<string, number>>;
type Owned<T> = T & { ownerId: string };

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

export const notSoldOf = (deal: Pick<DealRow, "offered" | "reportId">) => Math.max(0, deal.offered - (deal.reportId ? 1 : 0));

export function conversionOf(sold: number, lost: number): number | null {
  return sold + lost ? Math.round((sold / (sold + lost)) * 100) : null;
}

export function salesMembers(
  people: Pick<SalesMember, "id" | "name" | "role" | "teamName">[],
  counts: Counts,
  deals: Owned<DealRow>[],
  lost: Owned<LostRow>[],
): SalesMember[] {
  return people
    .map((p) => {
      const d = deals.filter((x) => x.ownerId === p.id);
      const l = lost.filter((x) => x.ownerId === p.id);
      return {
        ...p,
        analyzed: counts.analyzed.get(p.id) ?? 0,
        offered: counts.offered.get(p.id) ?? 0,
        sold: d.length,
        lost: l.length,
        notSold: d.reduce((s, x) => s + notSoldOf(x), 0) + l.reduce((s, x) => s + x.offered, 0),
        revenueUsd: d.reduce((s, x) => s + x.priceUsd, 0),
        open: counts.open.get(p.id) ?? 0,
        stale: counts.stale.get(p.id) ?? 0,
        daysToDeal: avg(d.map((x) => x.days)),
      };
    })
    .sort((a, b) => b.sold - a.sold || b.offered - a.offered || a.name.localeCompare(b.name));
}

export function salesTotals(members: SalesMember[], deals: DealRow[]): SalesTotals {
  const sum = (k: keyof Pick<SalesMember, "analyzed" | "offered" | "sold" | "lost" | "notSold" | "revenueUsd" | "open" | "stale">) => members.reduce((s, m) => s + m[k], 0);
  const sold = sum("sold");
  const withCars = deals.filter((d) => d.offered > 0);
  return {
    analyzed: sum("analyzed"),
    offered: sum("offered"),
    sold,
    lost: sum("lost"),
    notSold: sum("notSold"),
    revenueUsd: sum("revenueUsd"),
    open: sum("open"),
    stale: sum("stale"),
    conversionPct: conversionOf(sold, sum("lost")),
    carsPerDeal: avg(withCars.map((d) => d.offered)),
    daysToDeal: avg(deals.map((d) => d.days)),
  };
}

export function reasonCounts(lost: Pick<LostRow, "reason">[]): [LostReason, number][] {
  const map = new Map<LostReason, number>();
  for (const l of lost) map.set(l.reason, (map.get(l.reason) ?? 0) + 1);
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}
