import { query } from "@/lib/server/db";
import { route } from "@/lib/server/route";
import { requireSuperadmin } from "@/lib/server/superadmin";
import { sourceValue } from "@/lib/shared/partners";
import type { Lead, LeadsData } from "@/types/guest";

interface LeadRow {
  id: string;
  source: string;
  username: string;
  name: string;
  contact: string;
  ref: string;
  kind: Lead["kind"];
  reports: number;
  created_at: Date;
  company: string;
}

async function sourcesOf(refs: string[]): Promise<Map<string, string>> {
  const codes = [...new Set(refs.map((r) => r.replace(/^(ref|partner):/, "")).filter(Boolean))];
  if (!codes.length) return new Map();
  const [companies, partners] = await Promise.all([
    query<{ id: string; code: string }>("select id, ref_code as code from companies where ref_code = any($1) and kind = 'team'", [codes]),
    query<{ id: string; code: string }>("select id, code from partners where code = any($1)", [codes]),
  ]);
  const byCompany = new Map(companies.map((c) => [c.code, sourceValue("company", c.id)]));
  const byPartner = new Map(partners.map((p) => [p.code, sourceValue("partner", p.id)]));
  return new Map(refs.map((r) => {
    const code = r.replace(/^(ref|partner):/, "");
    const value = r.startsWith("partner:") ? byPartner.get(code) : r.startsWith("ref:") ? byCompany.get(code) : byCompany.get(code) ?? byPartner.get(code);
    return [r, value ?? ""];
  }));
}

const csvCell = (v: string | number) => {
  const s = String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

async function handleGET(request: Request) {
  const user = await requireSuperadmin();
  if (user instanceof Response) return user;
  const rows = await query<LeadRow>("select id::text, source, username, name, contact, ref, kind, reports, created_at, company from leads order by created_at desc limit 1000");
  const sources = await sourcesOf(rows.map((r) => r.ref));
  const leads: Lead[] = rows.map((r) => ({ id: Number(r.id), source: r.source, username: r.username, name: r.name, contact: r.contact, ref: r.ref, kind: r.kind, reports: r.reports, createdAt: r.created_at.toISOString(), company: r.company, origin: sources.get(r.ref) ?? "" }));
  if (new URL(request.url).searchParams.get("format") === "csv") {
    const head = ["date", "kind", "company", "name", "username", "contact", "ref", "free_reports"];
    const body = leads.map((l) => [l.createdAt.slice(0, 10), l.kind, l.company, l.name, l.username ? `@${l.username}` : "", l.contact, l.ref, l.reports].map(csvCell).join(";"));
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
