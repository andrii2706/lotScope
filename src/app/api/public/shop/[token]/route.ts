import { audit } from "@/lib/server/audit";
import { companySettings, costSettings } from "@/lib/server/company";
import { query } from "@/lib/server/db";
import { fail, readJson } from "@/lib/server/http";
import { notifyUser } from "@/lib/server/notify";
import { carTitle } from "@/lib/server/review";
import { route } from "@/lib/server/route";
import { findShopLink, saveQuote, type ShopLink } from "@/lib/server/shops";
import { EMPTY_LOT } from "@/lib/shared/defaults";
import { fmtInt, langOf, t, withLang } from "@/lib/shared/i18n";
import { normalizeQuote } from "@/lib/shared/shops";
import { QUOTE_CURRENCY_LABEL } from "@/config/shops";
import type { Report } from "@/types/report";
import type { PublicShopRequest } from "@/types/shops";

interface Ctx {
  params: Promise<{ token: string }>;
}

const GONE = "Посилання більше не діє. Попросіть компанію надіслати нове.";

async function load(link: ShopLink) {
  const rows = await query<{ title: string; body: Report; photos: number; requester: string | null }>(
    `select r.title, r.body, (select count(*) from report_photos p where p.report_id = r.id)::int as photos,
            (select u.name from users u where u.id = $3) as requester
       from reports r where r.id = $1 and r.company_id = $2`,
    [link.report_id, link.company_id, link.created_by],
  );
  return rows[0] ?? null;
}

async function handleGET(_request: Request, { params }: Ctx) {
  const { token } = await params;
  const link = await findShopLink(token);
  if (!link) return fail(404, GONE);
  const report = await load(link);
  if (!report) return fail(404, GONE);
  const settings = await companySettings(link.company_id);
  const body = report.body;
  const a = body.analysis;
  const open = !link.expired;
  const { notes: _notes, bidUsd: _bid, marketPriceUsd: _market, marketPricePln: _pln, marketSource: _source, lotNumber: _number, auction: _auction, ...lot } = body.lot;
  void _number;
  void _auction;
  void _notes;
  void _bid;
  void _market;
  void _pln;
  void _source;
  const data: PublicShopRequest = {
    state: open ? "open" : "expired",
    company: { name: settings.companyName, contact: settings.companyContact, logo: settings.logoDataUrl, accent: settings.accentColor, market: settings.market },
    requester: report.requester ?? "",
    shop: open ? link.shop : { name: "", city: "", phone: "" },
    title: carTitle(body.lot, report.title),
    lot: open ? { ...EMPTY_LOT, ...lot, notes: "", bidUsd: 0, marketPriceUsd: 0, lotNumber: "" } : { ...EMPTY_LOT, year: body.lot.year, make: body.lot.make, model: body.lot.model },
    impactZone: open ? a.impactZone : "",
    structuralRisk: open ? a.structuralRisk : "low",
    structuralRiskNote: open ? a.structuralRiskNote : "",
    airbag: open ? a.airbagAssessment : "unknown",
    parts: open ? a.damagedParts.map((p) => ({ part: p.part, action: p.action, note: p.note })) : [],
    missingViews: open ? a.missingViews : [],
    photos: open ? Array.from({ length: report.photos }, (_, n) => `/api/public/shop/${encodeURIComponent(token)}/photo/${n}`) : [],
    expiresAt: new Date(link.expires_at).toISOString(),
    quote: open ? link.quote : null,
  };
  return Response.json({ request: data }, { headers: { "cache-control": "no-store" } });
}

async function handlePOST(request: Request, { params }: Ctx) {
  const { token } = await params;
  const link = await findShopLink(token);
  if (!link || link.expired) return fail(404, GONE);
  const settings = await costSettings(link.company_id);
  const quote = normalizeQuote(await readJson(request), { usdUah: settings.usdUah, usdPln: settings.usdPln });
  if (!quote) return fail(400, "Вкажіть ціну ремонту більше нуля.");
  if (!(await saveQuote(link.id, quote))) return fail(404, GONE);
  const report = await load(link);
  const car = carTitle(report?.body.lot, report?.title ?? "");
  const amount = `${fmtInt(quote.amount)} ${QUOTE_CURRENCY_LABEL[quote.currency]}`;
  await audit(null, "shop_quote", car, `${link.shop.name} · ${amount}`, link.company_id);
  if (link.created_by) {
    const notice = withLang(langOf(settings.market), () => ({
      title: t("СТО відповіло"),
      body: `${link.shop.name} · ${car} · ${fmtInt(quote.amount)} ${QUOTE_CURRENCY_LABEL[quote.currency]}`,
      url: `/report/${link.report_id}#shops`,
    }));
    await notifyUser(link.created_by, notice).catch(() => null);
  }
  return Response.json({ quote });
}

export const GET = route(handleGET);
export const POST = route(handlePOST);
