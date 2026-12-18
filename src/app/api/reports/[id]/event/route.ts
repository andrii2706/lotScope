import { audit } from "@/lib/server/audit";
import { requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { readJson, text } from "@/lib/server/http";
import { canOverrideApproval, isApproved } from "@/lib/shared/review";
import { reviewTarget } from "@/lib/server/review";
import { route } from "@/lib/server/route";

async function handlePOST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("pdf");
  if (user instanceof Response) return user;
  const { id } = await params;
  const body = await readJson<{ override?: unknown }>(request);
  if (body?.override === true && canOverrideApproval(user.role)) {
    const target = await reviewTarget(user, text(id, 40));
    if (target && target.require_approval && !isApproved(target.review)) await audit(user, "review_override", target.title || id, "PDF або друк");
  }
  const rows = await query<{ title: string }>("select title from reports where id = $1 and company_id = $2 and user_id = $3", [text(id, 40), user.companyId, user.id]);
  if (rows[0]) await audit(user, "report_pdf", rows[0].title || id);
  return Response.json({ ok: true });
}

export const POST = route(handlePOST);
