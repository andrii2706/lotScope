import { after } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { fail, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { AnalysisError, parseAnalysisInput } from "@/lib/server/analysis";
import { runJob } from "@/lib/server/jobs";
import type { AnalyzeRequest } from "@/types/report";

export const maxDuration = 180;

async function handleGET(request: Request) {
  const user = await requireUser("reports");
  if (user instanceof Response) return user;
  const ids = (new URL(request.url).searchParams.get("ids") ?? "").split(",").map((s) => text(s, 40)).filter(Boolean).slice(0, 30);
  if (!ids.length) return Response.json({ jobs: [] });
  const jobs = await query<{ report_id: string; status: string; error: string }>(
    "select report_id, status, error from analysis_jobs where company_id = $1 and report_id = any($2) and user_id = $3",
    [user.companyId, ids, user.id],
  );
  return Response.json({ jobs: jobs.map((j) => ({ reportId: j.report_id, status: j.status, error: j.error })) });
}

async function handlePOST(request: Request) {
  const user = await requireUser("analyze");
  if (user instanceof Response) return user;
  let body: (Partial<AnalyzeRequest> & { reportId?: unknown }) | null;
  try {
    body = await request.json();
  } catch {
    return fail(400, "Не вдалося прочитати запит.");
  }
  const reportId = text(body?.reportId, 40);
  const report = (await query<{ id: string }>("select id from reports where id = $1 and company_id = $2 and user_id = $3 and body->>'status' = 'pending'", [reportId, user.companyId, user.id]))[0];
  if (!report) return fail(404, "Звіт не знайдено.");
  try {
    parseAnalysisInput(body);
  } catch (error) {
    if (error instanceof AnalysisError) return fail(error.status, error.message, error.detail);
    throw error;
  }
  const payload = { lot: body?.lot, images: body?.images, history: body?.history, vinHistory: body?.vinHistory, pricing: body?.pricing };
  await query(
    `insert into analysis_jobs (report_id, company_id, user_id, payload) values ($1, $2, $3, $4::jsonb)
     on conflict (report_id) do update set payload = excluded.payload, status = 'pending', error = '', updated_at = now()`,
    [reportId, user.companyId, user.id, JSON.stringify(payload)],
  );
  after(() => runJob(reportId));
  return Response.json({ ok: true, reportId });
}

export const GET = route(handleGET);
export const POST = route(handlePOST);
