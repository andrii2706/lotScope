import { randomBytes } from "node:crypto";
import { currentUser } from "./auth.ts";
import { costSettings } from "./company.ts";
import { query } from "./db.ts";
import { listEmail, mailConfigured, sendMail } from "./mail.ts";
import { ensureRefCode } from "./refCode.ts";
import { companyRequiresApproval } from "./review.ts";
import { botUsername, escapeHtml, sendMessage, telegramConfigured } from "./telegram.ts";
import { calculate } from "../shared/calc.ts";
import { fmtDate, langOf, t, withLang } from "../shared/i18n.ts";
import { normalizeOutcome } from "../shared/outcome.ts";
import { JOURNEY_CLIENT_LABEL, PORTAL_TG_TTL_MIN, firstName, isDecision, isJourneyStep, maskEmail, sortJourney } from "../shared/portal.ts";
import { isApproved } from "../shared/review.ts";
import type { ClientStatus } from "@/types/clients";
import type { JourneyEntry, PortalOffer, PortalState, PublicOffer, PublicPortal } from "@/types/portal";
import type { Report, ReportReview } from "@/types/report";

export const PORTAL_TOKEN_RE = /^[A-Za-z0-9_-]{16,40}$/;

export const newPortalToken = () => randomBytes(18).toString("base64url");

const absolute = (path: string) => `${(process.env.APP_URL || "").replace(/\/+$/, "")}${path}`;

export interface PortalClient {
  id: string;
  company_id: string;
  name: string;
  email: string;
  status: ClientStatus;
  outcome: unknown;
  owner_id: string | null;
  owner_name: string | null;
  portal_token: string | null;
  portal_views: number;
  portal_viewed_at: Date | null;
  portal_reports: boolean;
  portal_telegram_id: string | null;
  company_name: string;
  ref_code: string | null;
  powered_by: boolean;
}

const CLIENT_COLS = `c.id, c.company_id, c.name, c.email, c.status, c.outcome, c.owner_id, u.name as owner_name, c.portal_token, c.portal_views, c.portal_viewed_at,
  c.portal_reports, c.portal_telegram_id, co.name as company_name, co.ref_code, co.powered_by`;

export async function portalClientById(id: string): Promise<PortalClient | null> {
  const rows = await query<PortalClient>(
    `select ${CLIENT_COLS} from clients c join companies co on co.id = c.company_id left join users u on u.id = c.owner_id where c.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function portalClientByToken(token: string): Promise<PortalClient | null> {
  if (!PORTAL_TOKEN_RE.test(token)) return null;
  const rows = await query<PortalClient>(
    `select ${CLIENT_COLS} from clients c join companies co on co.id = c.company_id left join users u on u.id = c.owner_id
      where c.portal_token = $1 and not co.suspended`,
    [token],
  );
  return rows[0] ?? null;
}

interface JourneyRow {
  id: string;
  step: string;
  at: string;
  note: string;
  has_photo: boolean;
  author: string | null;
}

async function journeyRows(clientId: string): Promise<JourneyRow[]> {
  return query<JourneyRow>(
    `select j.id, j.step, to_char(j.at, 'YYYY-MM-DD') as at, j.note, j.photo is not null as has_photo, u.name as author
       from client_journey j left join users u on u.id = j.user_id where j.client_id = $1`,
    [clientId],
  );
}

function toJourney(rows: JourneyRow[], photoUrl: (id: string) => string): JourneyEntry[] {
  return sortJourney(
    rows.filter((r) => isJourneyStep(r.step)).map((r) => ({ id: r.id, step: r.step as JourneyEntry["step"], at: r.at, note: r.note, photo: r.has_photo ? photoUrl(r.id) : null, author: r.author })),
  );
}

interface OfferRow {
  report_id: string;
  bid_usd: number;
  decision: string | null;
  decided_bid: number | null;
  decided_at: Date | null;
}

const toOffer = (r: OfferRow): PortalOffer => ({
  reportId: r.report_id,
  bidUsd: r.bid_usd,
  decision: isDecision(r.decision) ? r.decision : null,
  decidedBidUsd: r.decided_bid,
  decidedAt: r.decided_at?.toISOString() ?? null,
});

async function boughtCar(client: Pick<PortalClient, "outcome" | "company_id">): Promise<string> {
  const outcome = normalizeOutcome(client.outcome);
  if (outcome?.kind !== "bought") return "";
  if (outcome.car) return outcome.car;
  if (!outcome.reportId) return "";
  const rows = await query<{ title: string }>("select title from reports where id = $1 and company_id = $2", [outcome.reportId, client.company_id]);
  return rows[0]?.title ?? "";
}

export async function portalState(client: PortalClient): Promise<PortalState> {
  const [offers, journey, car, linked, requireApproval] = await Promise.all([
    query<OfferRow>(
      `select o.report_id, o.bid_usd, o.decision, o.decided_bid, o.decided_at from portal_offers o join reports r on r.id = o.report_id
        where o.client_id = $1 and r.client_id = $1`,
      [client.id],
    ),
    journeyRows(client.id),
    boughtCar(client),
    query<{ id: string; status: string | null; review: ReportReview | null }>("select id, body->>'status' as status, body->'review' as review from reports where client_id = $1 and company_id = $2", [client.id, client.company_id]),
    companyRequiresApproval(client.company_id),
  ]);
  const hidden: PortalState["hidden"] = {};
  for (const r of linked) {
    if (r.status) hidden[r.id] = "pending";
    else if (requireApproval && !isApproved(r.review)) hidden[r.id] = "approval";
  }
  return {
    enabled: Boolean(client.portal_token),
    token: client.portal_token,
    views: client.portal_views,
    viewedAt: client.portal_viewed_at?.toISOString() ?? null,
    showReports: client.portal_reports,
    telegramLinked: Boolean(client.portal_telegram_id),
    botReady: telegramConfigured() && Boolean(botUsername()),
    offers: offers.map(toOffer),
    journey: toJourney(journey, (id) => `/api/clients/${client.id}/journey/${id}/photo`),
    car,
    hidden,
  };
}

interface OfferReportRow {
  id: string;
  body: Report;
  has_cover: boolean;
  bid_usd: number | null;
  decision: string | null;
  decided_bid: number | null;
  decided_at: Date | null;
}

export async function portalReports(client: PortalClient): Promise<OfferReportRow[]> {
  if (!client.portal_reports) return [];
  const rows = await query<OfferReportRow>(
    `select r.id, r.body, exists (select 1 from report_photos p where p.report_id = r.id and p.idx = 0) as has_cover,
            o.bid_usd, o.decision, o.decided_bid, o.decided_at
       from reports r left join portal_offers o on o.report_id = r.id and o.client_id = r.client_id
      where r.client_id = $1 and r.company_id = $2 and r.body->>'status' is null
      order by r.created_at desc limit 30`,
    [client.id, client.company_id],
  );
  if (!(await companyRequiresApproval(client.company_id))) return rows;
  return rows.filter((r) => isApproved((r.body as Report & { review?: ReportReview | null }).review));
}

export async function publicPortal(client: PortalClient, token: string, count: boolean): Promise<PublicPortal> {
  const settings = await costSettings(client.company_id);
  const lang = langOf(settings.market);
  if (count) {
    const viewer = await currentUser().catch(() => null);
    if (!viewer || viewer.companyId !== client.company_id) {
      await query("update clients set portal_views = portal_views + 1, portal_viewed_at = now() where id = $1", [client.id]);
    }
  }
  const [reports, journey, car] = await Promise.all([portalReports(client), journeyRows(client.id), boughtCar(client)]);
  const refCode = client.powered_by === false ? "" : (client.ref_code ?? (await ensureRefCode(client.company_id, client.company_name)));
  let money: PublicPortal["money"] = { currency: settings.market === "pl" ? "PLN" : "USD", rate: 1 };
  const offers: PublicOffer[] = withLang(lang, () =>
    reports.map((r) => {
      const body = r.body;
      const cost = calculate(body.lot, settings, body.overrides ?? {}, { min: body.analysis.repairMinUsd, max: body.analysis.repairMaxUsd });
      money = { currency: cost.currency, rate: cost.rate };
      return {
        id: r.id,
        title: `${body.lot.year || ""} ${body.lot.make} ${body.lot.model}`.trim(),
        auction: body.lot.auction ?? "",
        damage: body.lot.primaryDamage ?? "",
        cover: r.has_cover ? `/api/public/portal/${token}/cover/${r.id}` : null,
        totalMinUsd: cost.totalMinUsd,
        totalMaxUsd: cost.totalMaxUsd,
        bidUsd: r.bid_usd ?? 0,
        decision: isDecision(r.decision) ? r.decision : null,
        decidedBidUsd: r.decided_bid,
        decidedAt: r.decided_at?.toISOString() ?? null,
        reportUrl: `/c/${token}/report/${r.id}`,
        demo: body.demo === true,
      };
    }),
  );
  return {
    company: { name: settings.companyName, contact: settings.companyContact, logo: settings.logoDataUrl, accent: settings.accentColor, market: settings.market, poweredBy: client.powered_by !== false, refCode },
    client: { firstName: firstName(client.name), status: client.status, email: maskEmail(client.email) },
    manager: client.owner_name ?? "",
    car,
    journey: toJourney(journey, (id) => `/api/public/portal/${token}/photo/${id}`),
    offers,
    money,
    telegram: { available: telegramConfigured() && Boolean(botUsername()), linked: Boolean(client.portal_telegram_id) },
  };
}

export async function notifyClientStep(client: PortalClient, entry: { step: string; at: string; note: string }): Promise<{ email: boolean; telegram: boolean }> {
  if (!client.portal_token || !isJourneyStep(entry.step)) return { email: false, telegram: false };
  const settings = await costSettings(client.company_id);
  const lang = langOf(settings.market);
  const car = (await boughtCar(client)) || withLang(lang, () => t("Ваше авто"));
  const link = absolute(`/c/${client.portal_token}`);
  const step = entry.step;
  const company = settings.companyName || client.company_name;
  const texts = withLang(lang, () => {
    const label = JOURNEY_CLIENT_LABEL[step];
    const day = fmtDate(`${entry.at}T12:00:00Z`, { day: "numeric", month: "long", timeZone: "UTC" }, lang);
    return {
      subject: t("{v0}: {v1} — {v2}", { v0: company, v1: car, v2: label }),
      intro: t("Новий етап для {v0}: {v1} ({v2}).", { v0: car, v1: label, v2: day }),
      line: t("Новий етап: {v0} ({v1})", { v0: label, v1: day }),
      button: t("Відкрити кабінет"),
    };
  });
  const note = entry.note.trim();
  const [email, telegram] = await Promise.all([
    client.email.includes("@") && mailConfigured()
      ? sendMail({ to: client.email, ...listEmail({ lang: lang === "pl" ? "pl" : "uk", subject: texts.subject, intro: texts.intro, items: note ? [note] : [], button: texts.button, link }) })
      : Promise.resolve(false),
    client.portal_telegram_id
      ? sendMessage(client.portal_telegram_id, `<b>${escapeHtml(car)}</b>\n${escapeHtml(texts.line)}${note ? `\n${escapeHtml(note)}` : ""}${link.startsWith("http") ? `\n${escapeHtml(link)}` : ""}`)
          .then((r) => r !== null)
          .catch(() => false)
      : Promise.resolve(false),
  ]);
  return { email, telegram };
}

export async function createPortalTelegramLink(clientId: string): Promise<string> {
  const code = `p_${randomBytes(18).toString("base64url")}`;
  await query("delete from portal_telegram_links where client_id = $1 or expires_at < now()", [clientId]);
  await query("insert into portal_telegram_links (code, client_id, expires_at) values ($1, $2, now() + make_interval(mins => $3))", [code, clientId, PORTAL_TG_TTL_MIN]);
  return `https://t.me/${botUsername()}?start=${code}`;
}

export async function linkPortalTelegram(code: string, chatId: string): Promise<{ company: string; market: string } | null> {
  const rows = await query<{ client_id: string }>("delete from portal_telegram_links where code = $1 and expires_at > now() returning client_id", [code]);
  const clientId = rows[0]?.client_id;
  if (!clientId) return null;
  const linked = await query<{ company: string; market: string | null }>(
    `update clients c set portal_telegram_id = $2 from companies co where c.id = $1 and co.id = c.company_id and c.portal_token is not null
      returning coalesce(nullif(co.settings->>'companyName', ''), co.name) as company, co.settings->>'market' as market`,
    [clientId, chatId],
  );
  return linked[0] ? { company: linked[0].company, market: linked[0].market ?? "ua" } : null;
}

export const isPortalCode = (code: string) => code.startsWith("p_") && code.length > 20;

export async function portalChatMarket(chatId: string): Promise<string | null> {
  const rows = await query<{ market: string | null }>(
    "select co.settings->>'market' as market from clients c join companies co on co.id = c.company_id where c.portal_telegram_id = $1 limit 1",
    [chatId],
  );
  return rows[0] ? (rows[0].market ?? "ua") : null;
}

export async function unlinkPortalTelegram(chatId: string): Promise<void> {
  await query("update clients set portal_telegram_id = null where portal_telegram_id = $1", [chatId]);
}

