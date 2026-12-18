import { audit, clientAudit } from "@/lib/server/audit";
import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { can } from "@/lib/shared/roles";
import { fail, readJson, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { findClient } from "@/lib/server/clients";
import { carTitle, companyRequiresApproval, dropReviewLinks, notifyRequester, setReview } from "@/lib/server/review";
import { approvedReview, isApproved, isOutcome, repairChanged } from "@/lib/shared/review";
import type { LotInput, ReportReview } from "@/types/report";

interface Ctx {
  params: Promise<{ id: string }>;
}

async function find(id: string, companyId: string) {
  const rows = await query<{ user_id: string | null; title: string; body: { analysis?: { repairMinUsd: number; repairMaxUsd: number }; overrides?: { repairMinUsd?: number; repairMaxUsd?: number }; review?: ReportReview | null; status?: string } }>("select user_id, title, body from reports where id = $1 and company_id = $2", [id, companyId]);
  return rows[0] ?? null;
}

async function handlePATCH(request: Request, { params }: Ctx) {
  const user = await requireUser("reports");
  if (user instanceof Response) return user;
  const { id } = await params;
  const row = await find(text(id, 40), user.companyId);
  if (!row) return fail(404, "Звіт не знайдено.");
  const body = await readJson<{ overrides?: unknown; expert?: unknown; clientId?: unknown; actualRepair?: unknown; approve?: unknown }>(request);
  if (body && "actualRepair" in body) {
    if (row.user_id !== user.id && !can(user, "expert") && !can(user, "reportsAll") && user.role !== "lead") return fail(403, "Фактичну вартість може внести автор звіту, експерт або керівник.");
    const raw = body.actualRepair as { usd?: unknown; note?: unknown } | null;
    const usd = typeof raw?.usd === "number" && Number.isFinite(raw.usd) ? Math.round(Math.min(Math.max(raw.usd, 0), 500_000)) : 0;
    const value = usd > 0 ? { usd, note: text(raw?.note, 300), at: new Date().toISOString(), by: user.name } : null;
    await query("update reports set body = jsonb_set(body, '{actualRepair}', $2::jsonb) where id = $1", [id, JSON.stringify(value)]);
    await audit(user, "report_actual", row.title || id, usd ? String(usd) : "");
    return Response.json({ ok: true, actualRepair: value });
  }
  if (body && "clientId" in body) {
    if (!can(user, "clients") || (row.user_id !== user.id && !can(user, "reportsAll") && user.role !== "lead")) return fail(403, "Прив'язати звіт до клієнта може автор звіту або керівник.");
    const wanted = text(body.clientId, 40);
    const client = wanted ? await findClient(user, wanted) : null;
    if (wanted && !client) return fail(404, "Клієнта не знайдено.");
    const before = (await query<{ client_id: string | null }>("select client_id from reports where id = $1", [id]))[0]?.client_id ?? null;
    await query("update reports set client_id = $2 where id = $1", [id, client?.id ?? null]);
    if (before !== (client?.id ?? null)) await query("delete from portal_offers where report_id = $1", [id]);
    if (client) await query("update clients set updated_at = now() where id = $1", [client.id]);
    await audit(user, "report_client", row.title || id, client?.name ?? "", undefined, client || before ? clientAudit(client?.id ?? before ?? "", [{ field: "report", from: client ? "" : row.title || id, to: client ? row.title || id : "" }]) : {});
    return Response.json({ ok: true, clientId: client?.id ?? null, clientName: client?.name ?? null });
  }
  const overrides = body?.overrides && typeof body.overrides === "object" ? body.overrides : null;
  const expert = body?.expert && typeof body.expert === "object" ? body.expert : null;
  if (!overrides && !expert) return fail(400, "Нічого змінювати.");
  if (expert && !can(user, "expert")) return fail(403, "Недостатньо прав для цієї дії.");
  if (overrides && !can(user, "expert") && (row.user_id !== user.id || !can(user, "save"))) {
    return fail(403, "Змінювати розрахунок може лише автор звіту або експерт СТО.");
  }
      if (expert) {
    const review = expert as { repairMinUsd?: unknown; repairMaxUsd?: unknown };
    if (
      typeof review.repairMinUsd !== "number" ||
      typeof review.repairMaxUsd !== "number" ||
      !Number.isFinite(review.repairMinUsd) ||
      !Number.isFinite(review.repairMaxUsd)
    ) {
      return fail(400, "Некоректна вартість ремонту.");
    }
    if (review.repairMinUsd > review.repairMaxUsd) {
      return fail(400, "Мінімальна вартість ремонту не може перевищувати максимальну.");
    }
  }
  if (overrides) {
    const amounts = overrides as { repairMinUsd?: unknown; repairMaxUsd?: unknown };
    const min = amounts.repairMinUsd ?? row.body.analysis?.repairMinUsd;
    const max = amounts.repairMaxUsd ?? row.body.analysis?.repairMaxUsd;
    if (typeof min !== "number" || typeof max !== "number" || !Number.isFinite(min) || !Number.isFinite(max)) {
      return fail(400, "Некоректна вартість ремонту.");
    }
    if (min > max) {
      return fail(400, "Мінімальна вартість ремонту не може перевищувати максимальну.");
    }
  }
  if (overrides) await query("update reports set body = jsonb_set(body, '{overrides}', $2::jsonb) where id = $1", [id, JSON.stringify(overrides)]);
  let reviewReset = false;
  if (overrides && !expert && !can(user, "expert") && isApproved(row.body.review) && row.body.analysis && repairChanged(row.body.overrides, overrides as { repairMinUsd?: number; repairMaxUsd?: number }, row.body.analysis)) {
    await setReview(id, null);
    if (await companyRequiresApproval(user.companyId)) await query("update reports set share_token = null, share_views = 0, share_viewed_at = null where id = $1", [id]);
    await audit(user, "review_cancel", row.title || id, "змінено вартість ремонту після погодження");
    reviewReset = true;
  }
  if (expert) {
    await query("update reports set body = jsonb_set(body, '{expert}', $2::jsonb) where id = $1", [id, JSON.stringify(expert)]);
    await audit(user, "report_review", row.title || id);
    if (isOutcome(body?.approve) && !row.body.status) {
      const name = typeof (expert as { expert?: unknown }).expert === "string" ? text((expert as { expert: string }).expert, 120) : "";
      const current = (await query<{ review: ReportReview | null; lot: LotInput; market: string | null }>(
        "select r.body->'review' as review, r.body->'lot' as lot, c.settings->>'market' as market from reports r join companies c on c.id = r.company_id where r.id = $1",
        [id],
      ))[0];
      const review = approvedReview(current?.review, { by: name || user.name, byId: user.id, outcome: body.approve });
      await setReview(id, review);
      await dropReviewLinks(id);
      await audit(user, "review_approve", row.title || id, body.approve === "corrected" ? "з поправками" : "");
      if (review.requestedById && review.requestedById !== user.id) await notifyRequester(review, current?.market ?? null, id, carTitle(current?.lot, row.title));
      return Response.json({ ok: true, review });
    }
  }
  return Response.json({ ok: true, reviewReset });
}

async function handleDELETE(_request: Request, { params }: Ctx) {
  const user = await requireUser("reports");
  if (user instanceof Response) return user;
  const { id } = await params;
  const row = await find(text(id, 40), user.companyId);
  if (!row) return Response.json({ ok: true });
  if (row.user_id !== user.id) return fail(403, "Видалити звіт може лише його автор.");
  await query("delete from reports where id = $1", [id]);
  await audit(user, "report_delete", row.title || id);
  return Response.json({ ok: true });
}

export const PATCH = route(handlePATCH);
export const DELETE = route(handleDELETE);
