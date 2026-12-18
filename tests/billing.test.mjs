import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addMonths,
  applyPlanPayment,
  blockReason,
  chargeIn,
  cycleOf,
  invoiceNumber,
  normalizeBillingConfig,
  normalizeSubscription,
  planPrice,
  takesSeat,
  prorationCredit,
  staleOrder,
  subscriptionKey,
  providerOptions,
  subscriptionState,
  usageSource,
} from "../src/lib/shared/billing.ts";

const now = new Date("2026-12-17T10:00:00Z");

test("config has no built-in prices and cleans input", () => {
  const empty = normalizeBillingConfig(null);
  assert.deepEqual(empty.plans, []);
  assert.deepEqual(empty.packs, []);
  assert.equal(empty.guest.freePerUser, 0);
  assert.equal(empty.providers.wayforpay, true);
  const c = normalizeBillingConfig({ plans: [{ id: "Team!", name: " Команда ", usd: "49,5", pln: 199, analyses: 40 }, { name: "" }], packs: [{ analyses: 0 }, { analyses: 50, usd: 60 }], yearlyDiscountPct: 150, providers: { stripe: false } });
  assert.equal(c.plans.length, 1);
  assert.equal(c.plans[0].id, "team");
  assert.equal(c.plans[0].usd, 49.5);
  assert.equal(c.packs.length, 1);
  assert.equal(c.yearlyDiscountPct, 90);
  assert.equal(c.providers.stripe, false);
});

test("subscription defaults to contract", () => {
  assert.equal(normalizeSubscription(undefined).mode, "contract");
  assert.equal(normalizeSubscription({ mode: "plan", seats: 0 }).seats, 1);
});

test("months clamp to the last day", () => {
  assert.equal(addMonths("2026-01-31T00:00:00.000Z", 1), "2026-02-28T00:00:00.000Z");
  assert.equal(addMonths("2026-12-17T10:00:00.000Z", 12), "2027-12-17T10:00:00.000Z");
});

test("usage cycle follows the anchor", () => {
  assert.deepEqual(cycleOf("2026-10-17T09:00:00.000Z", now), { start: "2026-12-17T09:00:00.000Z", end: "2027-01-17T09:00:00.000Z" });
  assert.deepEqual(cycleOf("2026-12-18T09:00:00.000Z", now), { start: "2026-12-18T09:00:00.000Z", end: "2027-01-18T09:00:00.000Z" });
});

test("plan price per seat, yearly discount", () => {
  assert.equal(planPrice({ usd: 49, pln: 199 }, 5, "month", 15, "USD"), 245);
  assert.equal(planPrice({ usd: 49, pln: 199 }, 5, "year", 15, "USD"), 2499);
  assert.equal(planPrice({ usd: 49, pln: 199 }, 2, "month", 0, "PLN"), 398);
});

test("paying the same plan extends, another plan starts now", () => {
  const sub = applyPlanPayment(normalizeSubscription({ mode: "none" }), { planId: "team", seats: 5, period: "month" }, { amount: 245, currency: "USD" }, now);
  assert.equal(sub.until, "2027-01-17T10:00:00.000Z");
  const again = applyPlanPayment(sub, { planId: "team", seats: 5, period: "month" }, { amount: 245, currency: "USD" }, new Date("2027-01-10T00:00:00Z"));
  assert.equal(again.until, "2027-02-17T10:00:00.000Z");
  assert.equal(again.anchor, sub.anchor);
  const bigger = applyPlanPayment(sub, { planId: "team", seats: 6, period: "month" }, { amount: 294, currency: "USD" }, new Date("2027-01-02T10:00:00Z"));
  assert.equal(bigger.until, "2027-02-02T10:00:00.000Z");
});

test("unused days are credited in the same currency", () => {
  const sub = applyPlanPayment(normalizeSubscription({ mode: "none" }), { planId: "team", seats: 5, period: "month" }, { amount: 310, currency: "USD" }, new Date("2026-12-01T00:00:00Z"));
  assert.equal(prorationCredit(sub, new Date("2026-12-16T00:00:00Z"), "USD"), 160);
  assert.equal(prorationCredit(sub, new Date("2026-12-16T00:00:00Z"), "UAH"), 0);
  assert.equal(prorationCredit(sub, new Date("2027-01-02T00:00:00Z"), "USD"), 0);
});

test("blocking and usage source", () => {
  const plan = applyPlanPayment(normalizeSubscription({ mode: "none" }), { planId: "team", seats: 1, period: "month" }, { amount: 49, currency: "USD" }, now);
  assert.equal(blockReason(plan, now, 3, 0), null);
  assert.equal(usageSource(plan, now, 3, 10), "plan");
  assert.equal(usageSource(plan, now, 0, 10), "pack");
  assert.equal(blockReason(plan, now, 0, 0), "empty");
  const later = new Date("2027-02-01T00:00:00Z");
  assert.equal(blockReason(plan, later, 5, 0), "expired");
  assert.equal(blockReason(plan, later, 5, 2), null);
  assert.equal(usageSource(plan, later, 5, 2), "pack");
  assert.equal(blockReason(normalizeSubscription({ mode: "none" }), now, 0, 0), "none");
  assert.equal(blockReason(normalizeSubscription({}), now, 0, 0), null);
  assert.equal(usageSource(normalizeSubscription({}), now, 0, 0), null);
  assert.equal(subscriptionState(plan, new Date("2027-01-14T00:00:00Z")).expiring, true);
});

test("charge currency follows market and provider", () => {
  assert.deepEqual(chargeIn(100, "USD", "wayforpay", 41.5), { amount: 4150, currency: "UAH" });
  assert.deepEqual(chargeIn(100, "USD", "stripe", 41.5), { amount: 100, currency: "USD" });
  assert.equal(chargeIn(100, "USD", "liqpay", 0), null);
  assert.deepEqual(chargeIn(400, "PLN", "stripe", 41.5), { amount: 400, currency: "PLN" });
  const all = { wayforpay: true, liqpay: true, stripe: true, invoice: true };
  assert.deepEqual(providerOptions("pl", all, all).map((p) => p.id), ["stripe", "invoice"]);
  assert.deepEqual(providerOptions("ua", { ...all, liqpay: false }, { ...all, stripe: false }).map((p) => p.id), ["wayforpay", "invoice"]);
});

test("invoice number", () => {
  assert.equal(invoiceNumber(141, now), "LS-2026-0141");
});

test("prepaid periods are credited in full and stale credits are refused", () => {
  const sub = applyPlanPayment(normalizeSubscription({ mode: "none" }), { planId: "team", seats: 5, period: "month" }, { amount: 310, currency: "USD" }, new Date("2026-12-01T00:00:00Z"));
  const ahead = applyPlanPayment(sub, { planId: "team", seats: 5, period: "month" }, { amount: 310, currency: "USD" }, new Date("2026-12-10T00:00:00Z"));
  assert.equal(ahead.until, "2027-02-01T00:00:00.000Z");
  assert.ok(prorationCredit(ahead, new Date("2026-12-16T00:00:00Z"), "USD") > 310);
  const created = new Date("2026-12-16T00:00:00Z");
  const item = { credit: 160, from: subscriptionKey(sub) };
  assert.equal(staleOrder(item, sub, created, new Date("2026-12-17T00:00:00Z")), false);
  assert.equal(staleOrder(item, ahead, created, new Date("2026-12-17T00:00:00Z")), true);
  assert.equal(staleOrder(item, sub, created, new Date("2026-12-28T00:00:00Z")), true);
  assert.equal(staleOrder({ credit: 0, from: "" }, ahead, created, new Date("2027-01-28T00:00:00Z")), false);
});

test("managers and team leads take paid seats", () => {
  assert.equal(takesSeat("manager"), true);
  assert.equal(takesSeat("lead"), true);
  assert.equal(takesSeat("admin"), false);
  assert.equal(takesSeat("expert"), false);
});

test("referral discount is half of one month and never above the order", async () => {
  const { referralDiscount } = await import("../src/lib/shared/billing.ts");
  assert.equal(referralDiscount(147, 50, 147), 73.5);
  assert.equal(referralDiscount(147, 50, 1587.6), 73.5);
  assert.equal(referralDiscount(147, 50, 40), 40);
  assert.equal(referralDiscount(147, 0, 147), 0);
});

test("commission counts only inside the referral window", async () => {
  const { commissionOf, withinReferral } = await import("../src/lib/shared/billing.ts");
  assert.equal(commissionOf(147, 20), 29.4);
  assert.equal(commissionOf(147, 0), 0);
  assert.equal(withinReferral("2026-01-10T00:00:00Z", 12, new Date("2026-12-31T00:00:00Z")), true);
  assert.equal(withinReferral("2026-01-10T00:00:00Z", 12, new Date("2027-01-11T00:00:00Z")), false);
  assert.equal(withinReferral("2026-01-10T00:00:00Z", 12, new Date("2026-01-09T00:00:00Z")), false);
  assert.equal(withinReferral("bad", 12, now), false);
});

test("a gift month extends an active plan from its end and an expired one from today", async () => {
  const { extendBy } = await import("../src/lib/shared/billing.ts");
  const live = normalizeSubscription({ mode: "plan", planId: "team", seats: 2, period: "month", anchor: "2026-12-01T00:00:00Z", until: "2027-01-01T00:00:00Z" });
  assert.equal(extendBy(live, 1, now)?.until?.slice(0, 10), "2027-02-01");
  const ended = { ...live, until: "2026-11-01T00:00:00Z" };
  assert.equal(extendBy(ended, 1, now)?.until?.slice(0, 10), "2027-01-17");
  assert.equal(extendBy(normalizeSubscription(null), 1, now), null);
});

test("car bills cover past months from the start, at most three at a time", async () => {
  const { monthsToBill, previousMonth } = await import("../src/lib/shared/billing.ts");
  assert.equal(previousMonth("2027-01"), "2026-12");
  assert.deepEqual(monthsToBill("2026-12", "2026-12", new Set()), []);
  assert.deepEqual(monthsToBill("2026-11", "2027-01", new Set()), ["2026-11", "2026-12"]);
  assert.deepEqual(monthsToBill("2026-11", "2027-01", new Set(["2026-11"])), ["2026-12"]);
  assert.equal(monthsToBill("2025-01", "2027-01", new Set()).length, 3);
  assert.deepEqual(monthsToBill("junk", "2027-01", new Set()), []);
});

test("per-car companies are blocked by an overdue bill or the monthly cap", () => {
  const cars = normalizeSubscription({ mode: "cars", cap: 400, anchor: "2026-12-01T00:00:00Z" });
  assert.equal(cars.mode, "cars");
  assert.equal(cars.cap, 400);
  assert.equal(blockReason(cars, now, 10, 0), null);
  assert.equal(blockReason(cars, now, 10, 0, true), "unpaid");
  assert.equal(blockReason(cars, now, 0, 0), "empty");
  assert.equal(usageSource(cars, now, 0, 5), "pack");
  assert.equal(usageSource(cars, now, 10, 5, true), null);
});
