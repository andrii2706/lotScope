import { test } from "node:test";
import assert from "node:assert/strict";
import { REFERRAL_DEFAULTS } from "../src/lib/shared/billing.ts";
import { makeReferral, normalizeReferralState, parseSource, pendingDiscount, sourceValue, sumMoney } from "../src/lib/shared/partners.ts";

const NOW = new Date("2026-12-18T10:00:00Z");

test("company referral keeps the discount and the gift, partner keeps the commission", () => {
  const byCompany = makeReferral("company", "c1", "avto-zahid", REFERRAL_DEFAULTS, 0, NOW);
  assert.equal(byCompany.discountPct, 50);
  assert.equal(byCompany.bonusMonths, 1);
  assert.equal(byCompany.commissionPct, 0);
  const byPartner = makeReferral("partner", "p1", "kargo", REFERRAL_DEFAULTS, 15, NOW);
  assert.equal(byPartner.bonusMonths, 0);
  assert.equal(byPartner.commissionPct, 15);
  assert.equal(byPartner.discountPct, 50);
  assert.equal(makeReferral("partner", "p1", "kargo", { ...REFERRAL_DEFAULTS, partnerDiscount: false }, 15, NOW).discountPct, 0);
});

test("referral state is read defensively", () => {
  assert.equal(normalizeReferralState(null), null);
  assert.equal(normalizeReferralState({ kind: "x", id: "c1", at: NOW.toISOString() }), null);
  const r = normalizeReferralState({ kind: "company", id: "c1", at: NOW.toISOString(), discountPct: 300, bonusMonths: 99, commissionPct: 20, bonus: "auto" });
  assert.equal(r?.discountPct, 100);
  assert.equal(r?.bonusMonths, 12);
  assert.equal(r?.commissionPct, 0);
  assert.equal(r?.bonus, "auto");
});

test("discount is offered once", () => {
  const r = makeReferral("company", "c1", "x", REFERRAL_DEFAULTS, 0, NOW);
  assert.equal(pendingDiscount(r), 50);
  assert.equal(pendingDiscount({ ...r, discountUsed: true }), 0);
  assert.equal(pendingDiscount(null), 0);
});

test("source values round-trip and reject junk", () => {
  assert.deepEqual(parseSource(sourceValue("partner", "pt1a2b")), { kind: "partner", id: "pt1a2b" });
  assert.equal(parseSource("company:"), null);
  assert.equal(parseSource("admin:1"), null);
  assert.equal(parseSource(42), null);
});

test("money sums are grouped by currency", () => {
  assert.deepEqual(sumMoney([{ amount: 10, currency: "USD" }, { amount: 2.5, currency: "USD" }, { amount: 100, currency: "UAH" }, { amount: 0, currency: "PLN" }]), [
    { amount: 100, currency: "UAH" },
    { amount: 12.5, currency: "USD" },
  ]);
});
