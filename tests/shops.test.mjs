import { test } from "node:test";
import assert from "node:assert/strict";
import { clientShopCards, matchShops, normalizeQuote, normalizeShop, shopCards, shopNeeds, shopRepairRange } from "../src/lib/shared/shops.ts";

const shop = (id, specs, extra = {}) => ({ id, name: id, city: "Львів", phone: "", contact: "", email: "", specs, rate: null, priceLevel: "mid", rating: 3, note: "", active: true, quotes: 0, ...extra });
const analysis = (extra = {}) => ({ damagedParts: [{ part: "Бампер передній", action: "replace" }], structuralRisk: "low", airbagAssessment: "not_deployed", repairMaxUsd: 2000, ...extra });

test("shop input is cleaned and checked", () => {
  assert.equal(normalizeShop({ name: "  " }), null);
  const s = normalizeShop({ name: " Захід  Авто ", specs: ["body", "x", "paint"], rate: "28,5", rating: 9, priceLevel: "cheap", email: "bad" });
  assert.equal(s.name, "Захід Авто");
  assert.deepEqual(s.specs, ["body", "paint"]);
  assert.equal(s.rate, 28.5);
  assert.equal(s.rating, 5);
  assert.equal(s.priceLevel, "mid");
  assert.equal(s.email, "");
  assert.equal(normalizeShop({ name: "A", rate: 0 }).rate, null);
});

test("needs come from the damage", () => {
  assert.deepEqual(shopNeeds(analysis(), { fuel: "petrol" }), ["body", "paint"]);
  assert.deepEqual(shopNeeds(analysis({ structuralRisk: "medium", airbagAssessment: "deployed" }), { fuel: "electric" }), ["body", "paint", "frame", "electrics", "ev"]);
  assert.deepEqual(shopNeeds(analysis({ damagedParts: [{ part: "Радіатор охолодження", action: "replace" }] }), { fuel: "petrol" }), ["body", "paint", "mechanics"]);
});

test("labour rate scales only the labour share", () => {
  assert.equal(shopRepairRange({ min: 2000, max: 3000 }, 35, null), null);
  assert.deepEqual(shopRepairRange({ min: 2000, max: 3000 }, 35, 35), { min: 2000, max: 3000 });
  assert.deepEqual(shopRepairRange({ min: 2000, max: 3000 }, 35, 28), { min: 1850, max: 2750 });
});

test("full matches first, partial only when nothing fits fully", () => {
  const shops = [shop("a", ["body"]), shop("b", ["body", "paint", "frame"], { rating: 5 }), shop("c", ["ev"]), shop("d", ["body", "paint", "frame"], { active: false })];
  const full = matchShops(shops, ["body", "paint", "frame"], { min: 1000, max: 2000 }, 30);
  assert.deepEqual(full.matches.map((m) => m.shop.id), ["b"]);
  assert.equal(full.skipped, 2);
  const partial = matchShops([shop("a", ["body"]), shop("c", ["ev"])], ["body", "frame"], { min: 1000, max: 2000 }, 30);
  assert.deepEqual(partial.matches.map((m) => [m.shop.id, m.full, m.missing]), [["a", false, ["frame"]]]);
});

test("quote converts to dollars and refuses empty amounts", () => {
  const rates = { usdUah: 41.5, usdPln: 4 };
  assert.equal(normalizeQuote({ amount: 0, currency: "uah" }, rates), null);
  assert.equal(normalizeQuote({ amount: 100, currency: "eur" }, rates), null);
  const q = normalizeQuote({ amount: 112000, currency: "uah", days: 12.4, comment: "ok", name: "Петро" }, rates, new Date("2026-12-18T10:00:00Z"));
  assert.equal(q.amountUsd, 2699);
  assert.equal(q.days, 12);
  assert.equal(q.at, "2026-12-18T10:00:00.000Z");
  assert.equal(normalizeQuote({ amount: 2700, currency: "usd" }, rates).amountUsd, 2700);
});

test("cards join matches with their latest request and keep other answers", () => {
  const m = { shop: shop("a", ["body"]), covered: ["body"], missing: [], full: true, repairMinUsd: null, repairMaxUsd: null };
  const req = (id, shopId, quote = null) => ({ id, shopId, shop: { name: id, city: "", phone: "" }, createdAt: "", expiresAt: "", expired: false, quote });
  const data = { matches: [m], requests: [req("q2", "a", { amountUsd: 1 }), req("q1", "a"), req("q3", "z"), req("q4", null, { amountUsd: 2 })] };
  const cards = shopCards(data);
  assert.deepEqual(cards.map((c) => [c.key, c.request?.id ?? null]), [["a", "q2"], ["q3", "q3"], ["q4", "q4"]]);
  assert.deepEqual(clientShopCards(data).map((c) => c.key), ["a", "q4"]);
});
