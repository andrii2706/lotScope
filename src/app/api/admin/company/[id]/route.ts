import { audit } from "@/lib/server/audit";
import { query } from "@/lib/server/db";
import { cancelInvites, inviteByEmail, removeUser } from "@/lib/server/members";
import { INVITABLE_BY_SUPERADMIN } from "@/lib/shared/roles";
import { fail, readJson, text } from "@/lib/server/http";
import { requireSuperadmin } from "@/lib/server/superadmin";
import { ensureRefCode, refCodeTaken } from "@/lib/server/refCode";
import { normalizeRefCode } from "@/lib/shared/refCode";
import { setReferral, sourceOptions } from "@/lib/server/partners";
import { normalizeReferralState, sourceValue } from "@/lib/shared/partners";
import { route } from "@/lib/server/route";

interface Ctx {
  params: Promise<{ id: string }>;
}

async function handleGET(_request: Request, { params }: Ctx) {
  const admin = await requireSuperadmin();
  if (admin instanceof Response) return admin;
  const { id } = await params;
  const company = (
    await query<{ id: string; name: string; kind: string; created_at: Date; ref_code: string | null; powered_by: boolean; referral: unknown }>(
      "select id, name, kind, created_at, ref_code, powered_by, referral from companies where id = $1",
      [id],
    )
  )[0];
  if (!company) return fail(404, "Компанію не знайдено.");
  if (!company.ref_code) company.ref_code = await ensureRefCode(company.id, company.name);
  const members = await query<{ id: string; name: string; email: string; role: string; active: boolean; google: boolean; created_at: Date; team: string | null; analyses: string; reports: string; last_seen: Date | null }>(
    `select u.id, u.name, u.email, u.role, u.active, (u.google_sub is not null) as google, u.created_at,
            (select t.name from teams t where t.id = u.team_id) as team,
            (select count(*) from audit_log a where a.user_id = u.id and a.action = 'analyze' and a.created_at >= date_trunc('month', now()))::text as analyses,
            (select count(*) from reports r where r.user_id = u.id)::text as reports,
            (select max(a.created_at) from audit_log a where a.user_id = u.id) as last_seen
       from users u where u.company_id = $1 order by u.created_at`,
    [id],
  );
  const invites = await query<{ role: string; email: string | null; expires_at: Date }>("select role, email, expires_at from invites where company_id = $1 and used_at is null and expires_at > now() order by created_at desc", [id]);
  const log = await query<{ id: string; actor: string; role: string; action: string; target: string; detail: string; created_at: Date }>(
    "select id::text, actor, role, action, target, detail, created_at from audit_log where company_id = $1 order by created_at desc limit 60",
    [id],
  );
  const stats = await query<{ month: string; analyses: string; unlocks: string; reports: string; pdfs: string }>(
    `select to_char(now(), 'YYYY-MM') as month,
            (select count(*) from audit_log where company_id = $1 and action = 'analyze' and created_at >= date_trunc('month', now()))::text as analyses,
            (select count(*) from audit_log where company_id = $1 and action = 'unlock' and created_at >= date_trunc('month', now()))::text as unlocks,
            (select count(*) from reports where company_id = $1)::text as reports,
            (select count(*) from audit_log where company_id = $1 and action = 'report_pdf' and created_at >= date_trunc('month', now()))::text as pdfs`,
    [id],
  );
  const ref = normalizeReferralState(company.referral);
  const referral = { source: ref ? sourceValue(ref.kind, ref.id) : "", at: ref?.at ?? null, discountUsed: ref?.discountUsed ?? false, bonus: ref?.bonus ?? "", options: (await sourceOptions()).filter((o) => o.value !== sourceValue("company", id)) };
  return Response.json({ company: { ...company, referral: undefined }, members, invites, log, stats: stats[0], referral });
}

async function handlePOST(request: Request, { params }: Ctx) {
  const admin = await requireSuperadmin();
  if (admin instanceof Response) return admin;
  const { id } = await params;
  const body = await readJson<{ action?: string; userId?: string; role?: string; email?: string; value?: unknown; code?: unknown }>(request);
  const exists = (await query<{ name: string; ref_code: string | null }>("select name, ref_code from companies where id = $1", [id]))[0];
  if (!exists) return fail(404, "Компанію не знайдено.");
  const userId = text(body?.userId, 40);
  const who = userId ? ((await query<{ email: string }>("select email from users where id = $1 and company_id = $2", [userId, id]))[0]?.email ?? userId) : "";

  switch (body?.action) {
    case "invite": {
      const role = INVITABLE_BY_SUPERADMIN.find((r) => r === body.role) ?? "manager";
      const sent = await inviteByEmail({ request, companyId: id, role, createdBy: admin.id, inviterName: admin.name, email: body.email });
      if ("error" in sent) return fail(sent.status, sent.error);
      await audit(admin, "invite_create", role, `${sent.email}${sent.emailed ? "" : " (лист не надіслано)"}`, id);
      return Response.json(sent);
    }
    case "cancelInvites":
      await cancelInvites(id);
      await audit(admin, "invite_cancel", exists.name, "", id);
      return Response.json({ ok: true });
    case "poweredBy": {
      if (typeof body.value !== "boolean") return fail(400, "Невідома дія.");
      await query("update companies set powered_by = $2 where id = $1", [id, body.value]);
      await audit(admin, "company_badge", exists.name, body.value ? "увімкнено" : "вимкнено", id);
      return Response.json({ ok: true });
    }
    case "refCode": {
      const code = normalizeRefCode(body.code);
      if (!code) return fail(400, "Код: від 3 до 32 латинських літер, цифр або дефісів, без дефіса на початку й у кінці.");
      if (code === exists.ref_code) return Response.json({ ok: true, refCode: code });
      if (await refCodeTaken(code, id)) return fail(409, "Цей код уже використовує інша компанія.");
      await query("update companies set ref_code = $2 where id = $1", [id, code]);
      await audit(admin, "company_ref", exists.name, `${exists.ref_code ?? ""} → ${code}`, id);
      return Response.json({ ok: true, refCode: code });
    }
    case "referral": {
      const next = await setReferral(id, body.value);
      if (next === "invalid") return fail(400, "Оберіть, звідки прийшла компанія.");
      await audit(admin, "company_referral", exists.name, next ? `${next.kind}:${next.code}` : "—", id);
      return Response.json({ ok: true });
    }
    case "remove":
      if (await removeUser(id, userId, "")) await audit(admin, "user_delete", who, "", id);
      return Response.json({ ok: true });
  }
  return fail(400, "Невідома дія.");
}

export const GET = route(handleGET);
export const POST = route(handlePOST);
