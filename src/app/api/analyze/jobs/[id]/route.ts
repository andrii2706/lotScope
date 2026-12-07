import { after } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { fail, text } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { runJob } from "@/lib/server/jobs";

export const maxDuration = 180;

async function handlePOST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("analyze");
  if (user instanceof Response) return user;
  const id = text((await params).id, 40);
  const rows = await query<{ report_id: string }>(
    "update analysis_jobs set status = 'pending', error = '', updated_at = now() where report_id = $1 and company_id = $2 and user_id = $3 and status = 'failed' and payload is not null returning report_id",
    [id, user.companyId, user.id],
  );
  if (!rows.length) return fail(409, "Повторити аналіз не вийде: фото вже не збережені. Запустіть новий аналіз.");
  await query(`update reports set body = jsonb_set(body - 'error', '{status}', '"pending"') where id = $1`, [id]);
  after(() => runJob(id));
  return Response.json({ ok: true });
}

export const POST = route(handlePOST);
