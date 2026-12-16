import { createHash, randomBytes } from "node:crypto";
import { query, tx } from "./db.ts";
import { listEmail, mailConfigured, sendMail } from "./mail.ts";
import { notifyUser } from "./notify.ts";
import { reportScope, reportScopeParams, reportScopeSql } from "./scope.ts";
import { langOf, t, withLang } from "../shared/i18n.ts";
import { REVIEW_LINK_DAYS } from "../shared/review.ts";
import type { CurrentUser } from "@/types/auth";
import type { CostOverrides, ExpertReview, LotInput, ReportReview } from "@/types/report";

const sha = (v: string) => createHash("sha256").update(v).digest("hex");
export const REVIEW_TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;

export interface ReviewTarget {
  id: string;
  title: string;
  user_id: string | null;
  status: string | null;
  review: ReportReview | null;
  lot: LotInput;
  market: string | null;
  company_name: string;
  require_approval: boolean;
}

export async function reviewTarget(user: CurrentUser, id: string): Promise<ReviewTarget | null> {
  const rows = await query<ReviewTarget>(
    `select r.id, r.title, r.user_id, r.body->>'status' as status, r.body->'review' as review, r.body->'lot' as lot,
            c.settings->>'market' as market, c.name as company_name, coalesce((c.settings->>'requireApproval')::boolean, false) as require_approval
       from reports r join companies c on c.id = r.company_id
      where r.id = $1 and r.company_id = $2 and ${reportScopeSql("r", 3)}`,
    [id, user.companyId, ...reportScopeParams(reportScope(user))],
  );
  return rows[0] ?? null;
}

export async function companyRequiresApproval(companyId: string): Promise<boolean> {
  const rows = await query<{ on: boolean }>("select coalesce((settings->>'requireApproval')::boolean, false) as on from companies where id = $1", [companyId]);
  return rows[0]?.on === true;
}

export async function setReview(reportId: string, review: ReportReview | null): Promise<void> {
  await query("update reports set body = jsonb_set(body, '{review}', $2::jsonb) where id = $1", [reportId, JSON.stringify(review)]);
}

export async function companyExperts(companyId: string): Promise<{ id: string; name: string; email: string }[]> {
  return query<{ id: string; name: string; email: string }>("select id, name, email from users where company_id = $1 and role = 'expert' and active order by name", [companyId]);
}

export const carTitle = (lot: LotInput | null | undefined, fallback: string) => (lot ? `${lot.year} ${lot.make} ${lot.model}`.trim() : "") || fallback;

export async function notifyExperts(opts: { companyId: string; market: string | null; reportId: string; car: string; requester: string; origin: string }): Promise<number> {
  const experts = await companyExperts(opts.companyId);
  const lang = langOf(opts.market);
  const url = `/report/${opts.reportId}#expert`;
  const link = `${opts.origin}${url}`;
  const notice = withLang(lang, () => ({ title: t("Звіт чекає погодження"), body: t("{v0} · надіслав {v1}", { v0: opts.car, v1: opts.requester }), url }));
  const mail = withLang(lang, () =>
    listEmail({
      lang,
      subject: `LotScope: ${t("Звіт чекає погодження")}`,
      intro: t("{v0} просить перевірити й погодити оцінку пошкоджень і ремонту.", { v0: opts.requester }),
      items: [opts.car],
      button: t("Відкрити звіт"),
      link,
    }),
  );
  await Promise.allSettled(
    experts.flatMap((e) => [notifyUser(e.id, notice), mailConfigured() && e.email && !e.email.endsWith("@lotscope.demo") ? sendMail({ to: e.email, ...mail }) : null]),
  );
  return experts.length;
}

export async function notifyRequester(review: ReportReview, market: string | null, reportId: string, car: string): Promise<void> {
  if (!review.requestedById || review.requestedById === "") return;
  const lang = langOf(market);
  const notice = withLang(lang, () => ({
    title: review.outcome === "corrected" ? t("Оцінку погоджено з поправками") : t("Оцінку погоджено"),
    body: t("{v0} · експерт {v1}", { v0: car, v1: review.approvedBy }),
    url: `/report/${reportId}`,
  }));
  await notifyUser(review.requestedById, notice).catch(() => null);
}

export async function createReviewLink(opts: { reportId: string; companyId: string; email: string; name: string; createdBy: string }): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  await tx(async (c) => {
    await c.query("delete from review_links where report_id = $1", [opts.reportId]);
    await c.query(
      `insert into review_links (token_hash, report_id, company_id, email, name, created_by, expires_at)
       values ($1, $2, $3, $4, $5, $6, now() + make_interval(days => $7))`,
      [sha(token), opts.reportId, opts.companyId, opts.email, opts.name, opts.createdBy, REVIEW_LINK_DAYS],
    );
  });
  return token;
}

export async function dropReviewLinks(reportId: string): Promise<void> {
  await query("delete from review_links where report_id = $1", [reportId]);
}

export interface ReviewLink {
  token_hash: string;
  report_id: string;
  company_id: string;
  email: string;
  name: string;
  used_at: Date | null;
  expired: boolean;
}

export async function findReviewLink(token: string): Promise<ReviewLink | null> {
  if (!REVIEW_TOKEN_RE.test(token)) return null;
  const rows = await query<ReviewLink>(
    `select l.token_hash, l.report_id, l.company_id, l.email, l.name, l.used_at, (l.expires_at < now()) as expired
       from review_links l join companies c on c.id = l.company_id
      where l.token_hash = $1 and not c.suspended`,
    [sha(token)],
  );
  return rows[0] ?? null;
}

export async function submitExternalReview(opts: {
  tokenHash: string;
  companyId: string;
  reportId: string;
  reportTitle: string;
  expert: ExpertReview;
  overrides: CostOverrides | null;
  review: ReportReview;
}): Promise<boolean> {
  return tx(async (c) => {
    const claimed = await c.query("update review_links set used_at = now() where token_hash = $1 and used_at is null and expires_at > now() returning 1", [opts.tokenHash]);
    if (!claimed.rowCount) return false;
    await c.query("update reports set body = jsonb_set(body, '{expert}', $2::jsonb) where id = $1", [opts.reportId, JSON.stringify(opts.expert)]);
    if (opts.overrides) await c.query("update reports set body = jsonb_set(body, '{overrides}', $2::jsonb) where id = $1", [opts.reportId, JSON.stringify(opts.overrides)]);
    await c.query("update reports set body = jsonb_set(body, '{review}', $2::jsonb) where id = $1", [opts.reportId, JSON.stringify(opts.review)]);
    if (opts.expert.lesson) {
      await c.query(
        `insert into lessons (id, company_id, rule, tag, report_id, report_title, expert, active)
         values ($1, $2, $3, $4, $5, $6, $7, false)
         on conflict (id) do update set rule = excluded.rule, tag = excluded.tag, expert = excluded.expert, report_title = excluded.report_title, active = false
         where lessons.company_id = excluded.company_id`,
        [`x-${opts.companyId.slice(0, 6)}-${opts.reportId}`, opts.companyId, opts.expert.lesson, opts.expert.lessonTag, opts.reportId, opts.reportTitle, opts.expert.expert],
      );
    }
    return true;
  });
}
