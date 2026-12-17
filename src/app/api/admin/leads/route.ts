import { query } from "@/lib/server/db";
import { route } from "@/lib/server/route";
import { requireSuperadmin } from "@/lib/server/superadmin";
import type { Lead, LeadsData } from "@/types/guest";

interface LeadRow {
  id: string;
  source: string;
  username: string;
  name: string;
  contact: string;
  ref: string;
  kind: "demo" | "paid";
  reports: number;
  created_at: Date;
}

const csvCell = (v: string | number) => {
  const s = String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

async function handleGET(request: Request) {
  const user = await requireSuperadmin();
  if (user instanceof Response) return user;
  const rows = await query<LeadRow>("select id::text, source, username, name, contact, ref, kind, reports, created_at from leads order by created_at desc limit 1000");
  const leads: Lead[] = rows.map((r) => ({ id: Number(r.id), source: r.source, username: r.username, name: r.name, contact: r.contact, ref: r.ref, kind: r.kind, reports: r.reports, createdAt: r.created_at.toISOString() }));
  if (new URL(request.url).searchParams.get("format") === "csv") {
    const head = ["date", "kind", "name", "username", "contact", "ref", "free_reports"];
    const body = leads.map((l) => [l.createdAt.slice(0, 10), l.kind, l.name, l.username ? `@${l.username}` : "", l.contact, l.ref, l.reports].map(csvCell).join(";"));
    return new Response(`\uFEFF${[head.join(";"), ...body].join("\r\n")}`, {
      headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="lotscope-leads.csv"', "cache-control": "no-store" },
    });
  }
  const stats = await query<{ today: number; reports30: number; paid30: number; leads30: number }>(
    `select (select count(*) from guest_reports where status = 'done' and created_at > date_trunc('day', now()))::int as today,
            (select count(*) from guest_reports where status = 'done' and created_at > now() - interval '30 days')::int as reports30,
            (select count(*) from guest_reports where paid and paid_at > now() - interval '30 days')::int as paid30,
            (select count(*) from leads where created_at > now() - interval '30 days')::int as leads30`,
  );
  const data: LeadsData = { leads, stats: stats[0] ?? { today: 0, reports30: 0, paid30: 0, leads30: 0 } };
  return Response.json(data);
}

export const GET = route(handleGET);
