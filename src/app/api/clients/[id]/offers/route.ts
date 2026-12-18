import { audit, clientAudit } from "@/lib/server/audit";
import { requireUser } from "@/lib/server/auth";
import { findClient } from "@/lib/server/clients";
import { query } from "@/lib/server/db";
import { fail, readJson, text } from "@/lib/server/http";
import { portalClientById, portalState } from "@/lib/server/portal";
import { route } from "@/lib/server/route";
import { reportScope, reportScopeParams, reportScopeSql } from "@/lib/server/scope";
import { usd } from "@/lib/shared/calc";
import { cleanBid } from "@/lib/shared/portal";

interface Ctx {
  params: Promise<{ id: string }>;
}

async function handlePUT(request: Request, { params }: Ctx) {
  const user = await requireUser("clients");
  if (user instanceof Response) return user;
  const client = await findClient(user, text((await params).id, 40));
  if (!client) return fail(404, "Клієнта не знайдено.");
  const body = await readJson<{ reportId?: unknown; bidUsd?: unknown }>(request);
  const reportId = text(body?.reportId, 40);
  const bid = cleanBid(body?.bidUsd);
  if (!reportId || bid === null) return fail(400, "Вкажіть ставку в доларах.");
  const reports = await query<{ id: string; title: string }>(
    `select r.id, r.title from reports r where r.id = $1 and r.client_id = $2 and r.company_id = $3 and ${reportScopeSql("r", 4)}`,
    [reportId, client.id, user.companyId, ...reportScopeParams(reportScope(user))],
  );
  const report = reports[0];
  if (!report) return fail(404, "Звіт не знайдено.");
  const before = await query<{ bid_usd: number }>("select bid_usd from portal_offers where report_id = $1 and client_id = $2", [report.id, client.id]);
  if (before[0]?.bid_usd !== bid) {
    await query(
      `insert into portal_offers (report_id, client_id, bid_usd, updated_at) values ($1, $2, $3, now())
       on conflict (report_id) do update set client_id = excluded.client_id, bid_usd = excluded.bid_usd, decision = null, decided_bid = null, decided_at = null, updated_at = now()`,
      [report.id, client.id, bid],
    );
    await audit(user, "client_offer", client.name, `${report.title || report.id}: ${bid ? usd(bid) : "—"}`, undefined, clientAudit(client.id, [{ field: "bid", from: before[0] ? String(before[0].bid_usd) : "", to: String(bid) }]));
  }
  const fresh = await portalClientById(client.id);
  return Response.json({ portal: fresh ? await portalState(fresh) : null });
}

export const PUT = route(handlePUT);
