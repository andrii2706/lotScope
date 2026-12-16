import { audit } from "@/lib/server/audit";
import { costSettings } from "@/lib/server/company";
import { query } from "@/lib/server/db";
import { fail, readJson } from "@/lib/server/http";
import { carTitle, findReviewLink, notifyRequester, submitExternalReview } from "@/lib/server/review";
import { EMPTY_LOT } from "@/lib/shared/defaults";
import { route } from "@/lib/server/route";
import { LESSON_TAGS } from "@/lib/shared/lessons";
import { moneyOf } from "@/lib/shared/calc";
import { approvalOf, approvedReview, normalizeExternalReview, repairChanged } from "@/lib/shared/review";
import type { PublicReview, Report } from "@/types/report";

interface Ctx {
  params: Promise<{ token: string }>;
}

const GONE = "Посилання більше не діє. Попросіть менеджера надіслати нове.";

async function load(token: string) {
  const link = await findReviewLink(token);
  if (!link) return null;
  const rows = await query<{ id: string; title: string; body: Report; photos: number }>(
    "select r.id, r.title, r.body, (select count(*) from report_photos p where p.report_id = r.id)::int as photos from reports r where r.id = $1 and r.company_id = $2",
    [link.report_id, link.company_id],
  );
  const report = rows[0];
  return report ? { link, report } : null;
}

async function handleGET(_request: Request, { params }: Ctx) {
  const { token } = await params;
  const found = await load(token);
  if (!found) return fail(404, GONE);
  const { link, report } = found;
  const settings = await costSettings(link.company_id);
  const body = report.body;
  const a = body.analysis;
  const state = link.used_at ? "done" : link.expired ? "expired" : "open";
  const company = { name: settings.companyName, contact: settings.companyContact, logo: settings.logoDataUrl, accent: settings.accentColor, market: settings.market };
  if (state !== "open") {
    const closed: PublicReview = {
      state,
      company,
      requester: "",
      name: "",
      title: carTitle(body.lot, report.title),
      lot: { ...EMPTY_LOT, year: body.lot.year, make: body.lot.make, model: body.lot.model },
      analysis: { summary: "", verdict: "caution", conditionScore: 0, impactZone: "", structuralRisk: "low", structuralRiskNote: "", airbagAssessment: "unknown", airbagNote: "", damagedParts: [], scenarios: [], repairMinUsd: 0, repairMaxUsd: 0, redFlags: [], missingViews: [] },
      repair: { minUsd: 0, maxUsd: 0 },
      photos: [],
      ...moneyOf(settings),
      expert: null,
      approval: state === "done" ? approvalOf(body.review) : null,
    };
    return Response.json({ review: closed }, { headers: { "cache-control": "no-store" } });
  }
  const { notes: _notes, marketPricePln: _pln, ...lot } = body.lot;
  void _notes;
  void _pln;
  const data: PublicReview = {
    state,
    company,
    requester: body.review?.requestedBy ?? "",
    name: link.name,
    title: carTitle(body.lot, report.title),
    lot: { ...lot, notes: "", bidUsd: 0, marketPriceUsd: 0 },
    analysis: {
      summary: a.summary,
      verdict: a.verdict,
      conditionScore: a.conditionScore,
      impactZone: a.impactZone,
      structuralRisk: a.structuralRisk,
      structuralRiskNote: a.structuralRiskNote,
      airbagAssessment: a.airbagAssessment,
      airbagNote: a.airbagNote,
      damagedParts: a.damagedParts,
      scenarios: a.scenarios,
      repairMinUsd: a.repairMinUsd,
      repairMaxUsd: a.repairMaxUsd,
      redFlags: a.redFlags,
      missingViews: a.missingViews ?? [],
    },
    repair: { minUsd: body.overrides?.repairMinUsd ?? a.repairMinUsd, maxUsd: body.overrides?.repairMaxUsd ?? a.repairMaxUsd },
    photos: Array.from({ length: report.photos }, (_, i) => `/api/public/review/${token}/photo/${i}`),
    ...moneyOf(settings),
    expert: null,
    approval: null,
  };
  return Response.json({ review: data }, { headers: { "cache-control": "no-store" } });
}

async function handlePOST(request: Request, { params }: Ctx) {
  const { token } = await params;
  const found = await load(token);
  if (!found) return fail(404, GONE);
  const { link, report } = found;
  if (link.used_at) return fail(409, "Висновок за цим посиланням уже надіслано.");
  if (link.expired) return fail(410, GONE);
  if (report.body.status) return fail(409, GONE);
  const parsed = normalizeExternalReview(await readJson(request), report.body.analysis.damagedParts.length, [...LESSON_TAGS]);
  if ("error" in parsed) return fail(400, parsed.error);
  const { review: expert, outcome } = parsed;
  const range = { repairMinUsd: expert.repairMinUsd, repairMaxUsd: expert.repairMaxUsd };
  const changed = expert.repairMaxUsd > 0 && repairChanged(report.body.overrides, range, report.body.analysis);
  const review = approvedReview(report.body.review, { by: expert.expert, outcome });
  const saved = await submitExternalReview({
    tokenHash: link.token_hash,
    companyId: link.company_id,
    reportId: report.id,
    reportTitle: carTitle(report.body.lot, report.title),
    expert,
    overrides: changed ? { ...(report.body.overrides ?? {}), ...range } : null,
    review,
  });
  if (!saved) return fail(409, "Висновок за цим посиланням уже надіслано.");
  const actor = { id: "", name: `${expert.expert} (${link.email})`, role: "expert", companyId: link.company_id };
  await audit(actor, "report_review", report.title || report.id, "сторонній експерт", link.company_id);
  await audit(actor, "review_approve", report.title || report.id, outcome === "corrected" ? "з поправками" : "", link.company_id);
  const market = (await costSettings(link.company_id)).market;
  await notifyRequester(review, market, report.id, carTitle(report.body.lot, report.title));
  return Response.json({ ok: true });
}

export const GET = route(handleGET);
export const POST = route(handlePOST);
