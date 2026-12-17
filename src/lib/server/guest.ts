import { randomBytes } from "node:crypto";
import { audit } from "./audit.ts";
import { newId } from "./auth.ts";
import { runAnalysis, sanitizeLot } from "./analysis.ts";
import { billingConfig, createOrder, onOrderPaid, superadmins } from "./billing.ts";
import { costSettings } from "./company.ts";
import { query, tx } from "./db.ts";
import { downloadPhoto, safePhotoUrl } from "./lotPhotos.ts";
import { notifyUser } from "./notify.ts";
import { PaymentError, providersConfigured, startCardCheckout } from "./payments.ts";
import { auctionConfigured, callProvider } from "./provider.ts";
import { escapeHtml, sendMessage, tg, type InlineButton } from "./telegram.ts";
import { mapProviderRecord, parseLotQuery } from "../shared/auction.ts";
import { calculate, moneyRange } from "../shared/calc.ts";
import { chargeIn, fmtMoney, providerOptions } from "../shared/billing.ts";
import { mainRisk } from "../shared/decision.ts";
import { GUEST_DAYS, GUEST_MAX_PHOTOS, GUEST_PHOTO_BYTES, GUEST_REF_RE, guestShortText, leadContact } from "../shared/guest.ts";
import { VERDICT } from "../shared/labels.ts";
import { currentRates } from "../shared/rates.ts";
import { fmtNum, t, withLang } from "../shared/i18n.ts";
import type { CardProvider } from "@/types/billing";
import type { LotInput } from "@/types/report";

type Lang = "uk" | "pl";
type Market = "ua" | "pl";
type Defer = (fn: () => Promise<void>) => void;

const MAX_PHOTO_CHARS_TOTAL = 20_000_000;
const PENDING_MINUTES = 10;

const marketOf = (lang: Lang): Market => (lang === "pl" ? "pl" : "ua");
const inLang = <T>(lang: Lang, fn: () => T): T => withLang(lang, fn);
const price = (amount: number, currency: string) => fmtMoney(amount, currency, (n, o) => fmtNum(n, o));

export interface GuestSender {
  chatId: number;
  username: string;
  name: string;
  lang: Lang;
}

interface GuestRow {
  telegram_id: string;
  lang: string;
  used: number;
  awaiting: string;
  ref: string;
  username: string;
  name: string;
}

interface GuestReportRow {
  id: string;
  telegram_id: string;
  report_id: string | null;
  token: string;
  query: string;
  status: "waiting" | "pending" | "done" | "failed";
  paid: boolean;
  lang: string;
}

export function guestReady(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY) && auctionConfigured();
}

export async function ensureGuestCompany(market: Market): Promise<string> {
  const id = `guest-${market}`;
  await query(
    `insert into companies (id, name, kind, settings, powered_by) values ($1, 'LotScope', 'guest', $2::jsonb, false) on conflict (id) do nothing`,
    [id, JSON.stringify({ market, companyName: "LotScope" })],
  );
  return id;
}

async function guestOf(sender: GuestSender): Promise<GuestRow> {
  const rows = await query<GuestRow>(
    `insert into telegram_guests (telegram_id, username, name, lang) values ($1, $2, $3, $4)
     on conflict (telegram_id) do update set username = excluded.username, name = excluded.name, last_at = now()
     returning telegram_id, lang, used, awaiting, ref, username, name`,
    [String(sender.chatId), sender.username.slice(0, 64), sender.name.slice(0, 120), sender.lang],
  );
  return rows[0];
}

export async function isGuestEnabled(): Promise<boolean> {
  const config = await billingConfig();
  return config.guest.freePerUser > 0 || config.guest.fullReportUsd > 0 || config.guest.fullReportPln > 0;
}

export async function guestStart(sender: GuestSender, code: string | undefined): Promise<void> {
  const guest = await guestOf(sender);
  const ref = code ? GUEST_REF_RE.exec(code)?.[1] : undefined;
  if (ref && !guest.ref) await query("update telegram_guests set ref = $2 where telegram_id = $1", [guest.telegram_id, ref]);
  const config = await billingConfig();
  await inLang(sender.lang, () =>
    sendMessage(
      sender.chatId,
      config.guest.freePerUser > 0
        ? t("Привіт! Надішліть посилання на лот Copart чи IAAI або VIN — за хвилину пришлю коротку оцінку: стан, ремонт, ціну під ключ і головний ризик. Безкоштовно: {v0} звіти.", { v0: config.guest.freePerUser })
        : t("Привіт! Надішліть посилання на лот Copart чи IAAI або VIN — пришлю оцінку: стан, ремонт, ціну під ключ і головний ризик."),
    ),
  );
}

function offerButtons(id: string, price: string): InlineButton[][] {
  return [[{ text: t("Повний звіт · {v0}", { v0: price }), callback_data: `gp:${id}` }], [{ text: t("Демо для компанії"), callback_data: "gd" }]];
}

async function priceLabel(market: Market): Promise<string> {
  const config = await billingConfig();
  return inLang(market === "pl" ? "pl" : "uk", () => (market === "pl" ? price(config.guest.fullReportPln, "PLN") : price(config.guest.fullReportUsd, "USD")));
}

export async function guestMessage(sender: GuestSender, text: string, contact: string | undefined, defer: Defer): Promise<void> {
  const guest = await guestOf(sender);
  if (guest.awaiting === "lead") return saveLead(sender, guest, contact || text);
  const parsed = parseLotQuery(text.slice(0, 500));
  if (!parsed) {
    await inLang(sender.lang, () => sendMessage(sender.chatId, t("Надішліть посилання на лот Copart чи IAAI, номер лота або VIN з 17 символів.")));
    return;
  }
  if (!guestReady()) {
    await inLang(sender.lang, () => sendMessage(sender.chatId, t("Оцінка лотів тут зараз недоступна. Спробуйте трохи пізніше.")));
    return;
  }
  const busy = await query("select 1 from guest_reports where telegram_id = $1 and status in ('pending', 'running') and created_at > now() - make_interval(mins => $2)", [guest.telegram_id, PENDING_MINUTES]);
  if (busy.length) {
    await inLang(sender.lang, () => sendMessage(sender.chatId, t("Попередній звіт ще готується. Зачекайте, будь ласка.")));
    return;
  }
  const config = await billingConfig();
  const todayFree = await query<{ n: number }>("select count(*)::int as n from guest_reports where not paid and status in ('pending', 'running', 'done') and created_at > date_trunc('day', now())");
  const capReached = config.guest.dailyCap > 0 && (todayFree[0]?.n ?? 0) >= config.guest.dailyCap;
  const reserved = capReached
    ? []
    : await query<{ used: number }>("update telegram_guests set used = used + 1 where telegram_id = $1 and used < $2 returning used", [guest.telegram_id, config.guest.freePerUser]);
  const id = newId();
  const token = randomBytes(18).toString("base64url");
  const queryText = parsed.kind === "vin" ? parsed.value : `${parsed.auction}:${parsed.value}`;
  if (!reserved.length) {
    await query("insert into guest_reports (id, telegram_id, token, query, status) values ($1, $2, $3, $4, 'waiting')", [id, guest.telegram_id, token, queryText]);
    const label = await priceLabel(marketOf(sender.lang));
    await inLang(sender.lang, () =>
      sendMessage(
        sender.chatId,
        `${capReached ? t("Безкоштовні звіти на сьогодні закінчились.") : t("Безкоштовні звіти закінчились.")} ${t("Що далі?")}\n• ${t("Повний звіт за {v0} — фото з позначками, деталі, сценарії ремонту, усі статті розмитнення і витрат.", { v0: label })}\n• ${t("LotScope для компанії — звіти під вашим брендом, команда, клієнти. Покажемо демо.")}`,
        offerButtons(id, label),
      ),
    );
    return;
  }
  await query("insert into guest_reports (id, telegram_id, token, query, status) values ($1, $2, $3, $4, 'pending')", [id, guest.telegram_id, token, queryText]);
  await inLang(sender.lang, () => sendMessage(sender.chatId, t("Аналізую фото лота… зазвичай до 2 хвилин.")));
  defer(() => runGuestReport(id));
}

async function loadLot(queryText: string): Promise<{ lot: LotInput; photos: { mediaType: "image/jpeg" | "image/png" | "image/webp"; data: string }[] } | null> {
  const value = queryText.includes(":") ? queryText.slice(queryText.indexOf(":") + 1) : queryText;
  const raw = queryText.includes(":") ? await callProvider("/api/v1/get-car-lot", { lot_number: value }) : await callProvider("/api/v1/get-car-vin", { vin_number: value });
  const mapped = mapProviderRecord(raw);
  if (!mapped) return null;
  const lot = sanitizeLot(mapped.lot);
  if (!lot) return null;
  const urls = [...new Set(mapped.photoUrls)].map((u) => safePhotoUrl(u)).filter((u): u is URL => u !== null).slice(0, GUEST_MAX_PHOTOS);
  const photos: { mediaType: "image/jpeg" | "image/png" | "image/webp"; data: string }[] = [];
  let total = 0;
  for (let i = 0; i < urls.length; i += 4) {
    const got = await Promise.all(urls.slice(i, i + 4).map((u) => downloadPhoto(u)));
    for (const p of got) {
      if (!p || p.bytes.byteLength > GUEST_PHOTO_BYTES) continue;
      const data = p.bytes.toString("base64");
      if (total + data.length > MAX_PHOTO_CHARS_TOTAL) continue;
      total += data.length;
      photos.push({ mediaType: p.type as "image/jpeg" | "image/png" | "image/webp", data });
    }
  }
  return photos.length ? { lot, photos } : null;
}

async function guestReportRow(id: string): Promise<GuestReportRow | null> {
  const rows = await query<GuestReportRow>(
    "select g.id, g.telegram_id, g.report_id, g.token, g.query, g.status, g.paid, t.lang from guest_reports g join telegram_guests t on t.telegram_id = g.telegram_id where g.id = $1",
    [id],
  );
  return rows[0] ?? null;
}

const fullLink = (token: string) => `${(process.env.APP_URL || "").replace(/\/+$/, "")}/g/${token}`;

async function sendFullLink(row: GuestReportRow, title: string) {
  const lang: Lang = row.lang === "pl" ? "pl" : "uk";
  await inLang(lang, () =>
    sendMessage(row.telegram_id, t("Оплату отримано. Повний звіт по {v0}: {v1}\nПосилання діє {v2} днів.", { v0: escapeHtml(title), v1: fullLink(row.token), v2: GUEST_DAYS })),
  );
}

export async function runGuestReport(id: string): Promise<void> {
  const claimed = await query("update guest_reports set status = 'running' where id = $1 and status = 'pending' returning id", [id]);
  if (!claimed.length) return;
  const row = await guestReportRow(id);
  if (!row) return;
  const lang: Lang = row.lang === "pl" ? "pl" : "uk";
  const market = marketOf(lang);
  const refund = async (message: string) => {
    await query("update guest_reports set status = 'failed' where id = $1", [id]);
    if (!row.paid) {
      await query("update telegram_guests set used = greatest(0, used - 1) where telegram_id = $1", [row.telegram_id]);
      await inLang(lang, () => sendMessage(row.telegram_id, message));
      return;
    }
    await inLang(lang, () => sendMessage(row.telegram_id, t("Не вдалося зробити повний звіт по цьому лоту. Ми повернемо оплату протягом кількох робочих днів.")));
    await audit(null, "guest_refund", row.query, row.telegram_id);
    for (const admin of await superadmins()) {
      await notifyUser(admin, withLang("uk", () => ({ title: t("Потрібно повернути оплату гостю"), body: row.query, url: "/admin" }))).catch(() => undefined);
    }
  };
  try {
    const found = await loadLot(row.query);
    if (!found) return refund(inLang(lang, () => t("Не вдалося знайти цей лот або його фото. Перевірте посилання чи VIN. Безкоштовний звіт не списано.")));
    const companyId = await ensureGuestCompany(market);
    const settings = await costSettings(companyId);
    const result = await runAnalysis(
      { lot: found.lot, images: found.photos, history: [], vinHistory: null, pricing: { laborRateUsd: settings.laborRateUsd, paintPerPanelUsd: settings.paintPerPanelUsd, partsPreference: settings.partsPreference } },
      { companyId, market },
    );
    if (result.demo) return refund(inLang(lang, () => t("Оцінка лотів тут зараз недоступна. Спробуйте трохи пізніше.")));
    const lot = { ...found.lot, ...(result.lotPatch ?? {}) };
    const body = { lot, analysis: result.analysis, overrides: {}, demo: false, model: result.model, comparables: null, historyFiles: [], historyDocs: [], vinHistory: null, guest: true };
    const title = [lot.year, lot.make, lot.model].filter(Boolean).join(" ").slice(0, 200);
    const reportId = newId();
    await tx(async (c) => {
      await c.query("insert into reports (id, company_id, user_id, title, vin, body) values ($1, $2, null, $3, $4, $5)", [reportId, companyId, title, lot.vin.slice(0, 40), JSON.stringify(body)]);
      for (const [i, p] of found.photos.entries()) await c.query("insert into report_photos (report_id, idx, data) values ($1, $2, $3)", [reportId, i, `data:${p.mediaType};base64,${p.data}`]);
      await c.query("update guest_reports set report_id = $2, status = 'done' where id = $1", [id, reportId]);
    });
    await audit(null, "guest_report", title, row.paid ? "paid" : "free", companyId);
    const paidNow = (await query<{ paid: boolean }>("select paid from guest_reports where id = $1", [id]))[0]?.paid ?? row.paid;
    if (paidNow) return sendFullLink(row, title);
    const config = await billingConfig();
    const guest = (await query<{ used: number }>("select used from telegram_guests where telegram_id = $1", [row.telegram_id]))[0];
    const label = await priceLabel(market);
    await inLang(lang, () => {
      const cost = calculate(lot, settings, {}, { min: result.analysis.repairMinUsd, max: result.analysis.repairMaxUsd });
      const verdict = VERDICT[result.analysis.verdict] ?? VERDICT.caution;
      const text = guestShortText({
        title,
        lotLabel: lot.lotNumber ? t("лот {v0}", { v0: lot.lotNumber }) : "",
        verdict: `${verdict.label.toLowerCase()}`,
        score: result.analysis.conditionScore,
        zone: result.analysis.impactZone,
        repair: moneyRange(result.analysis.repairMinUsd, result.analysis.repairMaxUsd, cost),
        turnkey: moneyRange(cost.totalMinUsd, cost.totalMaxUsd, cost),
        risk: mainRisk({ analysis: result.analysis }).text,
        left: Math.max(0, config.guest.freePerUser - (guest?.used ?? 0)),
        free: config.guest.freePerUser,
      });
      return sendMessage(row.telegram_id, text, offerButtons(id, label));
    });
  } catch (error) {
    console.error("[guest] report", id, error instanceof Error ? error.message : error);
    await refund(inLang(lang, () => t("Не вдалося зробити оцінку. Спробуйте ще раз за кілька хвилин. Безкоштовний звіт не списано.")));
  }
}

export async function guestPay(sender: GuestSender, id: string): Promise<string> {
  const row = await guestReportRow(id);
  if (!row || row.telegram_id !== String(sender.chatId)) return inLang(sender.lang, () => t("Звіт не знайдено. Надішліть посилання на лот ще раз."));
  const lang: Lang = row.lang === "pl" ? "pl" : "uk";
  const market = marketOf(lang);
  const title = row.report_id ? ((await query<{ title: string }>("select title from reports where id = $1", [row.report_id]))[0]?.title ?? "") : "";
  if (row.paid) {
    await sendFullLink(row, title || row.query);
    return inLang(lang, () => t("Звіт уже оплачено."));
  }
  const open = await query("select 1 from billing_orders where kind = 'guest' and status = 'pending' and item->>'guestReportId' = $1 and created_at > now() - interval '1 hour' limit 1", [id]);
  if (open.length) return inLang(lang, () => t("Посилання на оплату вже надіслано вище."));
  const config = await billingConfig();
  const base = market === "pl" ? config.guest.fullReportPln : config.guest.fullReportUsd;
  const appUrl = (process.env.APP_URL || "").replace(/\/+$/, "");
  const provider = providerOptions(market, config.providers, providersConfigured()).find((p) => p.id !== "invoice")?.id as CardProvider | undefined;
  if (!(base > 0) || !provider || !appUrl) return inLang(lang, () => t("Оплата зараз недоступна. Спробуйте пізніше."));
  const rates = await currentRates().catch(() => null);
  const charge = chargeIn(base, market === "pl" ? "PLN" : "USD", provider, rates?.usdUah ?? 0);
  if (!charge) return inLang(lang, () => t("Оплата зараз недоступна. Спробуйте пізніше."));
  const companyId = await ensureGuestCompany(market);
  const orderTitle = inLang(lang, () => t("Повний звіт LotScope: {v0}", { v0: title || row.query }));
  const order = await createOrder({ companyId, userId: null, kind: "guest", item: { guestReportId: id, chatId: row.telegram_id, token: row.token }, title: orderTitle, amount: charge.amount, currency: charge.currency, provider });
  try {
    const url = await startCardCheckout(provider, { id: order.id, title: orderTitle, amount: charge.amount, currency: charge.currency }, { base: appUrl, returnUrl: `${appUrl}/g/${row.token}`, cancelUrl: `${appUrl}/g/${row.token}`, lang });
    await inLang(lang, () =>
      sendMessage(row.telegram_id, t("Оплатіть карткою — звіт прийде сюди одразу після оплати."), [[{ text: t("Оплатити {v0}", { v0: price(base, market === "pl" ? "PLN" : "USD") }), url }]]),
    );
    return inLang(lang, () => t("Посилання на оплату надіслано."));
  } catch (error) {
    if (error instanceof PaymentError) console.error("[guest] checkout", error.detail);
    else console.error("[guest] checkout", error);
    await query("update billing_orders set status = 'failed', error = 'checkout' where id = $1", [order.id]);
    return inLang(lang, () => t("Оплата зараз недоступна. Спробуйте пізніше."));
  }
}

export async function guestAskLead(sender: GuestSender): Promise<void> {
  await guestOf(sender);
  await query("update telegram_guests set awaiting = 'lead' where telegram_id = $1", [String(sender.chatId)]);
  await inLang(sender.lang, () =>
    tg("sendMessage", {
      chat_id: sender.chatId,
      text: t("Залиште номер телефону або назву компанії — менеджер LotScope зв'яжеться протягом робочого дня."),
      reply_markup: { keyboard: [[{ text: t("Поділитися номером"), request_contact: true }]], one_time_keyboard: true, resize_keyboard: true },
    }),
  );
}

async function saveLead(sender: GuestSender, guest: GuestRow, raw: string) {
  const contact = leadContact(raw);
  if (!contact || contact.startsWith("/")) {
    await query("update telegram_guests set awaiting = '' where telegram_id = $1", [guest.telegram_id]);
    await inLang(sender.lang, () => tg("sendMessage", { chat_id: sender.chatId, text: t("Скасовано."), reply_markup: { remove_keyboard: true } }));
    return;
  }
  await query(
    "insert into leads (source, telegram_id, username, name, contact, ref, kind, reports) values ('telegram', $1, $2, $3, $4, $5, 'demo', $6)",
    [guest.telegram_id, guest.username, guest.name, contact, guest.ref, guest.used],
  );
  await query("update telegram_guests set awaiting = '' where telegram_id = $1", [guest.telegram_id]);
  await audit(null, "guest_lead", guest.name || guest.username || guest.telegram_id, contact);
  await inLang(sender.lang, () => tg("sendMessage", { chat_id: sender.chatId, text: t("Дякуємо! Передали менеджеру."), reply_markup: { remove_keyboard: true } }));
  for (const id of await superadmins()) {
    await notifyUser(id, withLang("uk", () => ({ title: t("Новий лід з Telegram"), body: `${guest.name || guest.username}: ${contact}`, url: "/admin" }))).catch(() => undefined);
  }
}

let registered = false;

export async function cleanupGuestReports(): Promise<{ removed: number }> {
  const rows = await query(
    `delete from reports r using guest_reports g
      where g.report_id = r.id and ((not g.paid and g.created_at < now() - make_interval(days => $1)) or (g.paid and g.expires_at < now()))
      returning r.id`,
    [GUEST_DAYS],
  );
  await query("delete from guest_reports where status = 'waiting' and not paid and created_at < now() - make_interval(days => $1)", [GUEST_DAYS]);
  return { removed: rows.length };
}

export function registerGuestHooks(defer: Defer) {
  if (registered) return;
  registered = true;
  onOrderPaid("guest", async (order) => {
    const id = String(order.item.guestReportId ?? "");
    const rows = await query<{ status: string; telegram_id: string }>(
      `update guest_reports set paid = true, paid_at = now(), expires_at = now() + make_interval(days => $2),
              status = case when status in ('waiting', 'failed') then 'pending' else status end
        where id = $1 and not paid returning status, telegram_id`,
      [id, GUEST_DAYS],
    );
    const updated = rows[0];
    if (!updated) {
      await audit(null, "guest_refund", order.title, `double ${order.id}`);
      for (const admin of await superadmins()) {
        await notifyUser(admin, withLang("uk", () => ({ title: t("Потрібно повернути оплату гостю"), body: order.title, url: "/admin" }))).catch(() => undefined);
      }
      return;
    }
    const guest = (await query<GuestRow>("select telegram_id, lang, used, awaiting, ref, username, name from telegram_guests where telegram_id = $1", [updated.telegram_id]))[0];
    if (guest) {
      await query(
        `insert into leads (source, telegram_id, username, name, contact, ref, kind, reports)
         select 'telegram', $1, $2, $3, $4, $5, 'paid', $6 where not exists (select 1 from leads where telegram_id = $1 and kind = 'paid')`,
        [guest.telegram_id, guest.username, guest.name, guest.username ? `@${guest.username}` : "", guest.ref, guest.used],
      );
    }
    const row = await guestReportRow(id);
    if (!row) return;
    if (row.status === "done") {
      const title = row.report_id ? ((await query<{ title: string }>("select title from reports where id = $1", [row.report_id]))[0]?.title ?? "") : "";
      return sendFullLink(row, title || row.query);
    }
    if (row.status === "pending") {
      await inLang(row.lang === "pl" ? "pl" : "uk", () => sendMessage(row.telegram_id, t("Оплату отримано. Аналізую фото лота… зазвичай до 2 хвилин.")));
      defer(() => runGuestReport(id));
    }
  });
}
