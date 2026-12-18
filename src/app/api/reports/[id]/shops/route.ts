import { audit } from "@/lib/server/audit";
import { requireUser } from "@/lib/server/auth";
import { companySettings } from "@/lib/server/company";
import { query } from "@/lib/server/db";
import { appUrl, fail, readJson, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { reportScope, reportScopeParams, reportScopeSql } from "@/lib/server/scope";
import { createShopRequest, listShops, reportRequests } from "@/lib/server/shops";
import { matchShops, shopNeeds } from "@/lib/shared/shops";
import type { CurrentUser } from "@/types/auth";
import type { Report } from "@/types/report";
import type { ReportShopsData, ShopRequestCreated } from "@/types/shops";

interface Ctx {
  params: Promise<{ id: string }>;
}

type Body = Pick<Report, "lot" | "analysis" | "overrides" | "demo"> & { status?: string };

async function loadReport(user: CurrentUser, id: string): Promise<{ title: string; body: Body } | null> {
  const scope = reportScopeParams(reportScope(user));
  const rows = await query<{ title: string; body: Body }>(
    `select r.title, r.body from reports r where r.id = $1 and r.company_id = $2 and ${reportScopeSql("r", 3)}`,
    [id, user.companyId, ...scope],
  );
  return rows[0] ?? null;
}

async function handleGET(_request: Request, { params }: Ctx) {
  const user = await requireUser("reports");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const report = await loadReport(user, id);
  if (!report) return fail(404, "Звіт не знайдено.");
  const empty: ReportShopsData = { needs: [], matches: [], skipped: 0, requests: [], total: 0, companyRate: 0 };
  const body = report.body;
  if (body.status || body.demo) return Response.json(empty);
  const [shops, settings, requests] = await Promise.all([listShops(user.companyId), companySettings(user.companyId), reportRequests(id)]);
  const a = body.analysis;
  const needs = shopNeeds(a, body.lot);
  const range = { min: body.overrides?.repairMinUsd ?? a.repairMinUsd, max: body.overrides?.repairMaxUsd ?? a.repairMaxUsd };
  const companyRate = settings.market === "pl" ? settings.plLaborPln : settings.laborRateUsd;
  const { matches, skipped } = matchShops(shops, needs, range, companyRate);
  const data: ReportShopsData = { needs, matches, skipped, requests, total: shops.filter((s) => s.active).length, companyRate };
  return Response.json(data);
}

async function handlePOST(request: Request, { params }: Ctx) {
  const user = await requireUser("pdf");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const report = await loadReport(user, id);
  if (!report) return fail(404, "Звіт не знайдено.");
  if (report.body.status) return fail(409, "Звіт ще готується. Надішліть його в СТО, коли аналіз завершиться.");
  if (report.body.demo) return fail(409, "Демо-звіт не можна надіслати в СТО.");
  const input = await readJson<{ shopId?: unknown }>(request);
  const shopId = text(input?.shopId, 40);
  const shop = (await listShops(user.companyId)).find((s) => s.id === shopId && s.active);
  if (!shop) return fail(404, "СТО не знайдено.");
  const { token, request: created } = await createShopRequest({ companyId: user.companyId, reportId: id, shop, createdBy: user.id });
  await audit(user, "shop_request", report.title, shop.name);
  const data: ShopRequestCreated = { url: `${appUrl(request)}/s/${token}`, request: created };
  return Response.json(data);
}

export const GET = route(handleGET);
export const POST = route(handlePOST);
