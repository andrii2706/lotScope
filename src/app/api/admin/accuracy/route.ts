import { audit } from "@/lib/server/audit";
import { requireSuperadmin } from "@/lib/server/superadmin";
import { route } from "@/lib/server/route";
import { benchmarkSamples } from "@/lib/server/accuracy";
import { benchmarkCsvRows, benchmarkRows, errorStats } from "@/lib/shared/accuracy";
import { toCsv } from "@/lib/shared/stats";
import type { BenchmarkOverview } from "@/types/accuracy";

async function handleGET(request: Request) {
  const admin = await requireSuperadmin();
  if (admin instanceof Response) return admin;
  const { samples, companies, agreed } = await benchmarkSamples();
  if (new URL(request.url).searchParams.get("format") === "csv") {
    const rows = benchmarkRows(samples);
    await audit(admin, "accuracy_export", "", `${agreed} / ${rows.length}`, null);
    return new Response("\ufeff" + toCsv(benchmarkCsvRows(rows)), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="lotscope-accuracy-benchmark-${new Date().toISOString().slice(0, 10)}.csv"`,
        "cache-control": "no-store",
      },
    });
  }
  const overview: BenchmarkOverview = { companies, agreed, reports: samples.length, ai: errorStats(samples.map((s) => s.aiErrorPct)) };
  return Response.json(overview);
}

export const GET = route(handleGET);
