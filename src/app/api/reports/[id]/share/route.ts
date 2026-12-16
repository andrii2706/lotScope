import { randomBytes } from "node:crypto";
import { audit } from "@/lib/server/audit";
import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { fail, readJson, text } from "@/lib/server/http";
import { companyRequiresApproval } from "@/lib/server/review";
import { canOverrideApproval, isApproved } from "@/lib/shared/review";
import type { ReportReview } from "@/types/report";
import { route } from "@/lib/server/route";
import { reportScope, reportScopeParams, reportScopeSql } from "@/lib/server/scope";
import type { CurrentUser } from "@/types/auth";

interface Ctx {
  params: Promise<{ id: string }>;
}

async function visible(user: CurrentUser, id: string) {
  const rows = await query<{ id: string; title: string; status: string | null; review: ReportReview | null; share_token: string | null; share_views: number; share_viewed_at: Date | null }>(
    `select r.id, r.title, r.body->>'status' as status, r.body->'review' as review, r.share_token, r.share_views, r.share_viewed_at from reports r
      where r.id = $1 and r.company_id = $2 and ${reportScopeSql("r", 3)}`,
    [id, user.companyId, ...reportScopeParams(reportScope(user))],
  );
  return rows[0] ?? null;
}

async function handlePOST(request: Request, { params }: Ctx) {
  const user = await requireUser("pdf");
  if (user instanceof Response) return user;
  const row = await visible(user, text((await params).id, 40));
  if (!row) return fail(404, "Звіт не знайдено.");
  if (row.status) return fail(409, "Поділитися можна, коли аналіз завершиться.");
  if (row.share_token) return Response.json({ share: { token: row.share_token, views: row.share_views, viewedAt: row.share_viewed_at?.toISOString() ?? null } });
  if (!isApproved(row.review) && (await companyRequiresApproval(user.companyId))) {
    const body = await readJson<{ override?: unknown }>(request);
    if (body?.override !== true || !canOverrideApproval(user.role)) return fail(409, "Спершу оцінку має погодити експерт.");
    await audit(user, "review_override", row.title || row.id, "посилання для клієнта");
  }
  const token = randomBytes(18).toString("base64url");
  await query("update reports set share_token = $2, share_views = 0, share_viewed_at = null where id = $1", [row.id, token]);
  await audit(user, "report_share", row.title || row.id);
  return Response.json({ share: { token, views: 0, viewedAt: null } });
}

async function handleDELETE(_request: Request, { params }: Ctx) {
  const user = await requireUser("pdf");
  if (user instanceof Response) return user;
  const row = await visible(user, text((await params).id, 40));
  if (!row) return fail(404, "Звіт не знайдено.");
  await query("update reports set share_token = null, share_views = 0, share_viewed_at = null where id = $1", [row.id]);
  await audit(user, "report_unshare", row.title || row.id);
  return Response.json({ share: null });
}

export const POST = route(handlePOST);
export const DELETE = route(handleDELETE);
