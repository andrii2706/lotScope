import { audit } from "@/lib/server/audit";
import { newId, requireUser } from "@/lib/server/auth";
import { query, tx } from "@/lib/server/db";
import { MAX_REPORT_REQUEST, MAX_STORED_PHOTOS, isDataUrl, rowToReport } from "@/lib/server/reports";
import { can } from "@/lib/shared/roles";
import { PENDING_ANALYSIS } from "@/lib/shared/defaults";
import { reportScope, reportScopeParams, reportScopeSql } from "@/lib/server/scope";
import { fail, text } from "@/lib/server/http";
import { findClient } from "@/lib/server/clients";
import { route } from "@/lib/server/route";
import { sanitizeLot } from "@/lib/server/analysis";
import { normalizeAnalysis } from "@/lib/server/normalize";
import type { LotInput } from "@/types/report";
import type { ReportRow } from "@/types/system";

const LIMIT = 300;

async function handleGET() {
  const user = await requireUser("reports");
  if (user instanceof Response) return user;
  const rows = await query<ReportRow>(
    `select r.id, r.user_id, u.name as author, r.body, r.created_at, r.client_id, cl.name as client_name, r.share_token, r.share_views, r.share_viewed_at,
            case when cl.outcome->>'kind' = 'bought' and cl.outcome->>'reportId' = r.id then cl.outcome->>'at' end as bought_at,
            (select count(*) from report_photos p where p.report_id = r.id)::int as photos
       from reports r left join users u on u.id = r.user_id left join clients cl on cl.id = r.client_id
      where r.company_id = $1 and ${reportScopeSql("r", 2)}
      order by r.created_at desc limit ${LIMIT}`,
    [user.companyId, ...reportScopeParams(reportScope(user))],
  );
  return Response.json({ reports: rows.map(rowToReport), canSave: can(user, "save") });
}

async function handlePOST(request: Request) {
  const user = await requireUser("save");
  if (user instanceof Response) return user;
  const raw = await request.text();
  if (raw.length > MAX_REPORT_REQUEST) return fail(413, "Звіт завеликий для збереження. Спробуйте з меншою кількістю фото.");
  let input: Record<string, unknown>;
  try {
    input = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return fail(400, "Не вдалося прочитати звіт.");
  }
  const lot = input.lot as Record<string, unknown> | undefined;
  if (!lot || typeof lot !== "object" || !input.analysis || typeof input.analysis !== "object") return fail(400, "Звіт неповний.");
  const photos = Array.isArray(input.photos) ? input.photos.filter(isDataUrl).slice(0, MAX_STORED_PHOTOS) : [];
  const title = [lot.year, lot.make, lot.model].filter((v) => v !== undefined && v !== null && v !== "").join(" ").slice(0, 200);
  const vin = typeof lot.vin === "string" ? lot.vin.slice(0, 40) : "";
  const pending = input.pending === true && can(user, "analyze");
  const clean = sanitizeLot(lot as Partial<LotInput>);
  if (!clean) return fail(400, "Вкажіть марку, модель і рік авто.");
  const body = {
    lot: { ...lot, ...clean },
    analysis: pending ? PENDING_ANALYSIS : normalizeAnalysis(input.analysis),
    ...(pending ? { status: "pending" } : {}),
    overrides: input.overrides && typeof input.overrides === "object" ? input.overrides : {},
    demo: input.demo === true,
    model: typeof input.model === "string" ? input.model.slice(0, 80) : "",
    comparables: input.comparables ?? null,
    historyFiles: Array.isArray(input.historyFiles) ? input.historyFiles.filter((v) => typeof v === "string").slice(0, 10) : [],
    historyDocs: [],
    vinHistory: input.vinHistory ?? null,
  };
  const wantedClient = text(input.clientId, 40);
  const client = wantedClient && can(user, "clients") ? await findClient(user, wantedClient) : null;
  const id = newId();
  await tx(async (c) => {
    await c.query("insert into reports (id, company_id, user_id, title, vin, body, client_id) values ($1, $2, $3, $4, $5, $6, $7)", [id, user.companyId, user.id, title, vin, JSON.stringify(body), client?.id ?? null]);
    if (client) await c.query("update clients set updated_at = now() where id = $1", [client.id]);
    for (const [i, data] of photos.entries()) {
      await c.query("insert into report_photos (report_id, idx, data) values ($1, $2, $3)", [id, i, data]);
    }
  });
  await audit(user, "report_save", title || id, vin);
  const rows = await query<ReportRow>(
    "select r.id, r.user_id, u.name as author, r.body, r.created_at, r.client_id, cl.name as client_name, r.share_token, r.share_views, r.share_viewed_at, $2::int as photos from reports r left join users u on u.id = r.user_id left join clients cl on cl.id = r.client_id where r.id = $1",
    [id, photos.length],
  );
  return Response.json({ report: rowToReport(rows[0]) });
}

export const GET = route(handleGET);
export const POST = route(handlePOST);
