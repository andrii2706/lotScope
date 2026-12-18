import { after } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { fail, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { runJob } from "@/lib/server/jobs";
import { BLOCK_MESSAGE, releaseAnalysis, reserveAnalysis } from "@/lib/server/billing";

export const maxDuration = 180;

async function handlePOST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("analyze");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const ready = await query("select 1 from analysis_jobs where report_id = $1 and company_id = $2 and user_id = $3 and status = 'failed' and payload is not null", [id, user.companyId, user.id]);
  if (!ready.length) return fail(409, "Повторити аналіз не вийде: фото вже не збережені. Запустіть новий аналіз.");
  const seat = process.env.ANTHROPIC_API_KEY ? await reserveAnalysis(user) : { blocked: false, usageId: null };
  if (seat.blocked) return Response.json({ error: BLOCK_MESSAGE, code: "billing" }, { status: 402 });
  const rows = await query<{ report_id: string }>(
    "update analysis_jobs set status = 'pending', error = '', updated_at = now() where report_id = $1 and company_id = $2 and user_id = $3 and status = 'failed' and payload is not null returning report_id",
    [id, user.companyId, user.id],
  );
  if (!rows.length) {
    await releaseAnalysis(seat.usageId);
    return fail(409, "Повторити аналіз не вийде: фото вже не збережені. Запустіть новий аналіз.");
  }
  await query(`update reports set body = jsonb_set(body - 'error', '{status}', '"pending"') where id = $1`, [id]);
  after(() => runJob(id, seat.usageId));
  return Response.json({ ok: true });
}

export const POST = route(handlePOST);
