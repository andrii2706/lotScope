import { query } from "./db.ts";
import { audit } from "./audit.ts";
import { AnalysisError, parseAnalysisInput, runAnalysis } from "./analysis.ts";
import { notifyUser } from "./notify.ts";
import { attachUsage, releaseAnalysis } from "./billing.ts";
import { langOf, t, withLang } from "../shared/i18n.ts";
import type { AnalyzeRequest } from "@/types/report";
import type { Role } from "@/types/auth";

interface JobRow {
  report_id: string;
  company_id: string;
  user_id: string | null;
  payload: Partial<AnalyzeRequest> | null;
  name: string | null;
  role: Role | null;
  market: string | null;
  title: string;
}

export async function runJob(reportId: string, usageId: string | null = null): Promise<void> {
  const rows = await query<JobRow>(
    `update analysis_jobs j set status = 'running', attempts = attempts + 1, updated_at = now()
       from reports r left join users u on u.id = r.user_id left join companies c on c.id = r.company_id
      where j.report_id = $1 and r.id = j.report_id and j.status in ('pending', 'failed') and j.payload is not null
      returning j.report_id, j.company_id, j.user_id, j.payload, u.name, u.role, c.settings->>'market' as market, r.title`,
    [reportId],
  );
  const job = rows[0];
  if (!job) return void (await releaseAnalysis(usageId).catch((e) => console.error("[billing] release", e)));
  const market = job.market === "pl" ? "pl" : "ua";
  const actor = { id: job.user_id ?? "", name: job.name ?? "", role: job.role ?? "manager", companyId: job.company_id };
  try {
    const input = parseAnalysisInput(job.payload);
    const result = await runAnalysis(input, { companyId: job.company_id, market });
    await query(
      `update reports set body = (body - 'status' - 'error') || jsonb_build_object('analysis', $2::jsonb, 'demo', $3::boolean, 'model', $4::text, 'lot', coalesce(body->'lot', '{}'::jsonb) || $5::jsonb) where id = $1`,
      [reportId, JSON.stringify(result.analysis), result.demo, result.model, JSON.stringify(result.lotPatch ?? {})],
    );
    await query("update analysis_jobs set status = 'done', payload = null, error = '', updated_at = now() where report_id = $1", [reportId]);
    await audit(actor, "analyze", job.title, result.demo ? "демо" : "");
    await (result.demo ? releaseAnalysis(usageId) : attachUsage(usageId, reportId)).catch((e) => console.error("[billing] usage", e));
    if (job.user_id) {
      const lang = langOf(market);
      await notifyUser(job.user_id, {
        title: withLang(lang, () => t("Звіт готовий")),
        body: job.title,
        url: `/report/${reportId}`,
      }).catch((e) => console.error("[notify]", e));
    }
  } catch (error) {
    const message = error instanceof AnalysisError ? error.message : "Аналіз не вдався. Спробуйте ще раз.";
    console.error("[job]", reportId, error instanceof AnalysisError ? (error.detail ?? error.message) : error);
    await releaseAnalysis(usageId).catch((e) => console.error("[billing] release", e));
    await query("update analysis_jobs set status = 'failed', error = $2, updated_at = now() where report_id = $1", [reportId, message]);
    await query(`update reports set body = body || jsonb_build_object('status', 'failed', 'error', $2::text) where id = $1`, [reportId, message]);
  }
}
