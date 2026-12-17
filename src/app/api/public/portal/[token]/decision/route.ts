import { newId } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { fail, readJson, text } from "@/lib/server/http";
import { notifyUser } from "@/lib/server/notify";
import { portalClientByToken, portalReports } from "@/lib/server/portal";
import { route } from "@/lib/server/route";
import { usd } from "@/lib/shared/calc";
import { langOf, t, withLang } from "@/lib/shared/i18n";
import { canDecide, cleanBid, isDecision } from "@/lib/shared/portal";

async function handlePOST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const client = await portalClientByToken(token);
  if (!client) return fail(404, "Посилання більше не діє. Попросіть менеджера надіслати нове.");
  const body = await readJson<{ reportId?: unknown; decision?: unknown; bidUsd?: unknown }>(request);
  const reportId = text(body?.reportId, 40);
  const decision = body?.decision;
  if (!reportId || !isDecision(decision)) return fail(400, "Оберіть, чи підходить авто.");
  const report = (await portalReports(client)).find((r) => r.id === reportId);
  if (!report) return fail(404, "Пропозицію не знайдено.");
  const bid = report.bid_usd ?? 0;
  if (cleanBid(body?.bidUsd) !== bid) return fail(409, "Ставку змінено. Оновіть сторінку й перегляньте нову суму.");
  if (!canDecide({ bidUsd: bid, decision: report.decision === "approved" || report.decision === "declined" ? report.decision : null }, decision)) {
    return fail(409, "Рішення вже збережено або ставку ще не вказано. Зв'яжіться з менеджером.");
  }
  const saved = await query<{ report_id: string }>(
    `insert into portal_offers (report_id, client_id, bid_usd, decision, decided_bid, decided_at, updated_at) values ($1, $2, $3, $4, $3, now(), now())
     on conflict (report_id) do update set client_id = excluded.client_id, bid_usd = excluded.bid_usd, decision = excluded.decision, decided_bid = excluded.bid_usd, decided_at = now(), updated_at = now()
       where portal_offers.client_id <> excluded.client_id or (portal_offers.decision is null and portal_offers.bid_usd = excluded.bid_usd)
     returning report_id`,
    [report.id, client.id, bid, decision],
  );
  if (!saved[0]) return fail(409, "Рішення вже збережено або ставку ще не вказано. Зв'яжіться з менеджером.");
  const market = await query<{ market: string | null }>("select settings->>'market' as market from companies where id = $1", [client.company_id]);
  const title = `${report.body.lot.year || ""} ${report.body.lot.make} ${report.body.lot.model}`.trim();
  const line = withLang(langOf(market[0]?.market === "pl" ? "pl" : "ua"), () =>
    decision === "approved" ? t("Клієнт погодив ставку до {v0} · {v1}", { v0: usd(bid), v1: title }) : t("Клієнт: «Не підходить» · {v0}", { v0: title }),
  );
  await query("insert into client_events (id, client_id, company_id, user_id, author, kind, body) values ($1, $2, $3, null, $4, 'portal', $5)", [newId(), client.id, client.company_id, client.name, line]);
  await query("update clients set updated_at = now() where id = $1", [client.id]);
  if (client.owner_id) await notifyUser(client.owner_id, { title: client.name, body: line, url: `/clients/${client.id}` }).catch(() => undefined);
  return Response.json({ ok: true });
}

export const POST = route(handlePOST);
