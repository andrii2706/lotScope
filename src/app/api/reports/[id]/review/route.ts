import { audit } from "@/lib/server/audit";
import { requireUser } from "@/lib/server/auth";
import { appUrl, fail, readJson, text } from "@/lib/server/http";
import { reviewEmail, sendMail } from "@/lib/server/mail";
import { query } from "@/lib/server/db";
import { carTitle, companyExperts, createReviewLink, dropReviewLinks, notifyExperts, reviewTarget, setReview } from "@/lib/server/review";
import { route } from "@/lib/server/route";
import { langOf } from "@/lib/shared/i18n";
import { REVIEW_LINK_DAYS, canOverrideApproval, isApproved, isRequested, normalizeEmail, requestedReview } from "@/lib/shared/review";

interface Ctx {
  params: Promise<{ id: string }>;
}

async function handlePOST(request: Request, { params }: Ctx) {
  const user = await requireUser("reports");
  if (user instanceof Response) return user;
  if (user.role === "expert") return fail(403, "Експерт погоджує звіти, а не надсилає їх на погодження.");
  const target = await reviewTarget(user, text((await params).id, 40));
  if (!target) return fail(404, "Звіт не знайдено.");
  if (target.status) return fail(409, "Надіслати експерту можна, коли аналіз завершиться.");
  if (isApproved(target.review)) return fail(409, "Цю оцінку вже погоджено.");
  const body = await readJson<{ to?: unknown; email?: unknown; name?: unknown }>(request);
  const car = carTitle(target.lot, target.title);

  if (body?.to === "external") {
    if (!canOverrideApproval(user.role)) return fail(403, "Надіслати сторонньому експерту може адміністратор або керівник команди.");
    const email = normalizeEmail(body.email);
    if (!email) return fail(400, "Вкажіть пошту експерта.");
    const insider = await query("select 1 from users where company_id = $1 and lower(email) = $2 and role <> 'expert'", [user.companyId, email]);
    if (insider.length > 0) return fail(400, "Ця пошта належить працівнику вашої компанії. Сторонньому експерту надсилайте на його власну пошту, а експерту компанії — через «Експерт компанії».");
    const name = text(body.name, 120);
    const review = requestedReview({ by: user.name, byId: user.id, external: { email, name } });
    const token = await createReviewLink({ reportId: target.id, companyId: user.companyId, email, name, createdBy: user.id });
    await setReview(target.id, review);
    const url = `${appUrl(request)}/review/${token}`;
    const lang = langOf(target.market);
    const emailed = await sendMail({ to: email, ...reviewEmail({ name, requester: user.name, companyName: target.company_name, car, link: url, days: REVIEW_LINK_DAYS, lang }) });
    await audit(user, "review_request", target.title || target.id, `${email}${emailed ? "" : " (лист не надіслано)"}`);
    return Response.json({ review, url, days: REVIEW_LINK_DAYS, email, emailed });
  }

  if ((await companyExperts(user.companyId)).length === 0) return fail(409, canOverrideApproval(user.role) ? "У компанії ще немає експерта. Надішліть звіт сторонньому експерту на пошту." : "У компанії ще немає експерта. Зверніться до адміністратора або керівника команди.");
  const review = requestedReview({ by: user.name, byId: user.id });
  await dropReviewLinks(target.id);
  await setReview(target.id, review);
  const notified = await notifyExperts({ companyId: user.companyId, market: target.market, reportId: target.id, car, requester: user.name, origin: appUrl(request) });
  await audit(user, "review_request", target.title || target.id, "експерт компанії");
  return Response.json({ review, notified });
}

async function handleDELETE(_request: Request, { params }: Ctx) {
  const user = await requireUser("reports");
  if (user instanceof Response) return user;
  const target = await reviewTarget(user, text((await params).id, 40));
  if (!target) return fail(404, "Звіт не знайдено.");
  if (!isRequested(target.review)) return Response.json({ review: target.review });
  if (target.review?.requestedById !== user.id && !canOverrideApproval(user.role)) return fail(403, "Скасувати запит може той, хто його надіслав, або керівник.");
  await dropReviewLinks(target.id);
  await setReview(target.id, null);
  await audit(user, "review_cancel", target.title || target.id);
  return Response.json({ review: null });
}

export const POST = route(handlePOST);
export const DELETE = route(handleDELETE);
