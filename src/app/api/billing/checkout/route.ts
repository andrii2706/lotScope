import { requireUser } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { activeManagers, billingConfig, companySubscription, createOrder, markOrderFailed } from "@/lib/server/billing";
import { appUrl, fail, readJson, text } from "@/lib/server/http";
import { PaymentError, providersConfigured, startCardCheckout } from "@/lib/server/payments";
import { route } from "@/lib/server/route";
import { query } from "@/lib/server/db";
import { MAX_SEATS, chargeIn, monthLabel, normalizeBuyer, planPrice, prorationCredit, providerOptions, referralDiscount, round2, samePlan, subscriptionKey } from "@/lib/shared/billing";
import { normalizeReferralState, pendingDiscount } from "@/lib/shared/partners";
import { langOf, t, withLang } from "@/lib/shared/i18n";
import { currentRates } from "@/lib/shared/rates";
import type { BillingPeriod, BillingProvider, CarsItem, CheckoutResult, PackItem, PlanItem } from "@/types/billing";

async function handlePOST(request: Request) {
  const user = await requireUser("billing");
  if (user instanceof Response) return user;
  if (user.companyKind !== "team") return fail(403, "Оплата доступна лише компаніям.");
  const body = await readJson<Record<string, unknown>>(request);
  if (!body) return fail(400, "Не вдалося прочитати запит.");
  const config = await billingConfig();
  const provider = text(body.provider, 20) as BillingProvider;
  const option = providerOptions(user.market, config.providers, providersConfigured()).find((p) => p.id === provider);
  if (!option) return fail(400, "Цей спосіб оплати недоступний.");
  const base = user.market === "pl" ? "PLN" : "USD";
  const lang = langOf(user.market);
  const now = new Date();
  let kind: "plan" | "pack" | "cars";
  let item: PlanItem | PackItem | CarsItem;
  let amountBase: number;
  let title: string;
  if (body.kind === "plan") {
    const plan = config.plans.find((p) => p.enabled && p.id === text(body.planId, 24));
    if (!plan) return fail(400, "Такого тарифу немає.");
    const seats = Math.floor(Number(body.seats));
    if (!Number.isFinite(seats) || seats < 1 || seats > MAX_SEATS) return fail(400, "Вкажіть кількість менеджерів від 1 до 500.");
    const managers = await activeManagers(user.companyId);
    if (seats < managers) return fail(400, "У компанії більше менеджерів, керівників команд і запрошень, ніж місць у тарифі. Вимкніть зайвих на сторінці «Команда» або оберіть більше місць.");
    const period: BillingPeriod = body.period === "year" ? "year" : "month";
    const price = planPrice(plan, seats, period, config.yearlyDiscountPct, base);
    if (!(price > 0)) return fail(400, "Ціну цього тарифу ще не задано.");
    const sub = await companySubscription(user.companyId);
    if (sub.mode === "cars") return fail(409, "Ваша компанія платить за куплені авто. Щоб перейти на тариф, напишіть у підтримку LotScope.");
    const credit = samePlan(sub, plan.id, seats, period) ? 0 : prorationCredit(sub, now, base);
    amountBase = round2(price - credit);
    if (amountBase < 1) return fail(400, "Новий тариф дешевший за залишок поточного періоду. Змініть тариф, коли період закінчиться.");
    const referral = normalizeReferralState((await query<{ referral: unknown }>("select referral from companies where id = $1", [user.companyId]))[0]?.referral);
    const discount = referralDiscount(planPrice(plan, seats, "month", 0, base), pendingDiscount(referral), amountBase);
    amountBase = round2(amountBase - discount);
    if (amountBase < 1) return fail(400, "Сума до оплати замала. Оберіть інший тариф або напишіть у підтримку LotScope.");
    kind = "plan";
    item = { planId: plan.id, name: plan.name, seats, period, baseAmount: price, baseCurrency: base, credit, from: subscriptionKey(sub), ...(discount > 0 ? { discount } : {}) };
    title = withLang(lang, () => t("Тариф «{v0}», менеджерів: {v1}, {v2}", { v0: plan.name, v1: seats, v2: period === "year" ? t("рік") : t("місяць") }));
  } else if (body.kind === "pack") {
    const pack = config.packs.find((p) => p.id === text(body.packId, 24));
    const price = pack ? (base === "PLN" ? pack.pln : pack.usd) : 0;
    if (!pack || !(price > 0)) return fail(400, "Такого пакета немає.");
    kind = "pack";
    item = { packId: pack.id, analyses: pack.analyses };
    amountBase = price;
    title = withLang(lang, () => t("Пакет аналізів: {v0}", { v0: pack.analyses }));
  } else if (body.kind === "cars") {
    const bill = (await query<{ id: string; month: string; cars: number; amount: string; currency: string }>(
      "select id::text, month, cars, amount, currency from car_bills where id::text = $1 and company_id = $2 and paid_at is null",
      [text(body.billId, 20), user.companyId],
    ))[0];
    if (!bill || !(Number(bill.amount) > 0)) return fail(404, "Цей рахунок уже оплачено або його немає.");
    if (bill.currency !== base) return fail(409, "Валюта рахунку не збігається з ринком компанії. Напишіть у підтримку LotScope.");
    kind = "cars";
    item = { billId: bill.id, month: bill.month };
    amountBase = Number(bill.amount);
    title = withLang(lang, () => t("Куплені авто за {v0}: {v1}", { v0: monthLabel(bill.month), v1: bill.cars }));
  } else return fail(400, "Оберіть тариф або пакет.");

  const charge = chargeIn(amountBase, base, provider, (await currentRates())?.usdUah ?? 0);
  if (!charge) return fail(503, "Не вдалося отримати курс валют. Спробуйте за кілька хвилин.", "NBU rate missing");
  const buyer = normalizeBuyer(body.buyer);
  if (provider === "invoice" && (!buyer.name || !buyer.code)) return fail(400, "Вкажіть назву компанії й ЄДРПОУ або NIP для рахунку.");
  const order = await createOrder({ companyId: user.companyId, userId: user.id, kind, item, title, amount: charge.amount, currency: charge.currency, provider, buyer: provider === "invoice" ? buyer : undefined });
  const origin = appUrl(request);
  await audit(user, "billing_checkout", title, `${provider} ${charge.amount} ${charge.currency}`);
  if (provider === "invoice") return Response.json({ orderId: order.id, url: `/billing/invoice/${order.id}` } satisfies CheckoutResult);
  try {
    const url = await startCardCheckout(provider, { id: order.id, title, amount: charge.amount, currency: charge.currency }, {
      base: origin,
      returnUrl: `${origin}/billing?order=${order.id}`,
      cancelUrl: `${origin}/billing?order=${order.id}`,
      lang: lang === "pl" ? "pl" : "uk",
    });
    return Response.json({ orderId: order.id, url } satisfies CheckoutResult);
  } catch (error) {
    if (!(error instanceof PaymentError)) throw error;
    await markOrderFailed(order.id, "checkout");
    return fail(502, error.message, error.detail);
  }
}

export const POST = route(handlePOST);
