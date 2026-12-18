import { currentUser } from "./auth.ts";
import { costSettings } from "./company.ts";
import { query } from "./db.ts";
import { ensureRefCode } from "./refCode.ts";
import { calculate } from "../shared/calc.ts";
import { withLang, langOf } from "../shared/i18n.ts";
import { approvalOf } from "../shared/review.ts";
import { GUEST_TOKEN_RE } from "../shared/guest.ts";
import type { GuestReportState } from "@/types/guest";
import type { ExpertReview, PublicReport, Report } from "@/types/report";

export const TOKEN_RE = /^[A-Za-z0-9_-]{16,40}$/;

interface SharedRow {
  id: string;
  company_id: string;
  company_name: string;
  ref_code: string | null;
  powered_by: boolean;
  body: Report;
  created_at: Date;
  photos: number;
}

const SHARED_SELECT = `select r.id, r.company_id, c.name as company_name, c.ref_code, c.powered_by, r.body, r.created_at, (select count(*) from report_photos p where p.report_id = r.id)::int as photos
       from reports r join companies c on c.id = r.company_id`;

export async function findShared(token: string): Promise<SharedRow | null> {
  if (!TOKEN_RE.test(token)) return null;
  const rows = await query<SharedRow>(`${SHARED_SELECT} where r.share_token = $1 and not c.suspended and r.body->>'status' is null`, [token]);
  return rows[0] ?? null;
}

export async function publicReport(token: string, count: boolean): Promise<PublicReport | null> {
  const row = await findShared(token);
  if (!row) return null;
  return buildPublicReport(row, `/api/public/report/${token}/photo`, count);
}

export async function reportForPortal(reportId: string, companyId: string, photoBase: string): Promise<PublicReport | null> {
  const rows = await query<SharedRow>(`${SHARED_SELECT} where r.id = $1 and r.company_id = $2 and not c.suspended and r.body->>'status' is null`, [reportId, companyId]);
  return rows[0] ? buildPublicReport(rows[0], photoBase, false) : null;
}

export async function guestPublicReport(token: string): Promise<{ report: PublicReport | null; state: GuestReportState | null }> {
  if (!GUEST_TOKEN_RE.test(token)) return { report: null, state: null };
  const rows = await query<SharedRow & { paid: boolean; status: string; expired: boolean; title: string }>(
    `select r.id, r.company_id, c.name as company_name, c.ref_code, c.powered_by, r.body, r.created_at, r.title, g.paid, g.status,
            coalesce(g.expires_at < now(), false) as expired,
            (select count(*) from report_photos p where p.report_id = r.id)::int as photos
       from guest_reports g left join reports r on r.id = g.report_id left join companies c on c.id = r.company_id
      where g.token = $1`,
    [token],
  );
  const row = rows[0];
  if (!row) return { report: null, state: null };
  const state: GuestReportState = { paid: row.paid, failed: row.status === "failed", expired: row.expired, title: row.title ?? "" };
  if (!row.paid || row.expired || !row.id || !row.body) return { report: null, state };
  return { report: await buildPublicReport(row, `/api/public/guest/${token}/photo`, false, true), state };
}

async function buildPublicReport(row: SharedRow, photoBase: string, count: boolean, full = false): Promise<PublicReport> {
  const settings = await costSettings(row.company_id);
  const refCode = row.powered_by === false ? "" : (row.ref_code ?? (await ensureRefCode(row.company_id, row.company_name)));
  const body = row.body;
  const cost = withLang(langOf(settings.market), () =>
    calculate(body.lot, settings, body.overrides ?? {}, { min: body.analysis.repairMinUsd, max: body.analysis.repairMaxUsd }),
  );
  if (count) {
    const viewer = await currentUser().catch(() => null);
    if (!viewer || viewer.companyId !== row.company_id) {
      await query("update reports set share_views = share_views + 1, share_viewed_at = now() where id = $1", [row.id]);
    }
  }
  const a = body.analysis;
  const expert = (body as Report & { expert?: ExpertReview | null }).expert;
  const { notes: _notes, ...lot } = body.lot;
  void _notes;
  return {
    company: { name: settings.companyName, contact: settings.companyContact, logo: settings.logoDataUrl, accent: settings.accentColor, market: settings.market, poweredBy: row.powered_by !== false, refCode },
    title: `${body.lot.year} ${body.lot.make} ${body.lot.model}`.trim(),
    createdAt: row.created_at.toISOString(),
    lot: { ...lot, notes: "" },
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
      redFlags: a.redFlags,
      positives: a.positives,
      photoNotes: a.photoNotes,
      historyProvided: a.historyProvided,
      historySummary: a.historySummary,
      historyFindings: a.historyFindings,
    },
    expert: expert ? { expert: expert.expert, verdict: expert.verdict || null, comment: expert.comment } : null,
    approval: approvalOf(body.review),
    photos: Array.from({ length: row.photos }, (_, i) => `${photoBase}/${i}`),
    demo: body.demo === true,
    cost: {
      currency: cost.currency,
      rate: cost.rate,
      groups: cost.groups.map((g) => ({ title: g.title, subtotal: g.subtotal })),
      totalMinUsd: cost.totalMinUsd,
      totalMaxUsd: cost.totalMaxUsd,
      marketPriceUsd: cost.marketPriceUsd,
      savingsUsd: cost.savingsUsd,
      savingsPct: cost.savingsPct,
    },
    ...(full
      ? {
          full: {
            groups: withLang(langOf(settings.market), () => cost.groups.map((g) => ({ title: g.title, subtotal: g.subtotal, lines: g.lines.map((l) => ({ label: l.label, usd: l.usd })) }))),
            maxBidUsd: cost.maxBidUsd,
            missingViews: a.missingViews,
          },
        }
      : {}),
  };
}
