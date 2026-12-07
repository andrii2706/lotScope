import test from "node:test";
import assert from "node:assert/strict";
import { compareBest } from "../src/lib/shared/compare.ts";
import { decide, mainRisk } from "../src/lib/shared/decision.ts";
import { accuracyRow, accuracySummary } from "../src/lib/shared/accuracy.ts";
import { fillTemplate, sanitizeTemplates, templatesOf } from "../src/lib/shared/templates.ts";
import { goalsFor, normalizePrefs } from "../src/lib/shared/prefs.ts";
import { lineWhy, repairSourceOf } from "../src/lib/shared/costWhy.ts";
import { endOfDayIn } from "../src/lib/server/reminders.ts";
import { monthStartIn } from "../src/lib/server/goals.ts";
import { lotKey, wishFilters } from "../src/lib/shared/matches.ts";
import { PENDING_ANALYSIS } from "../src/lib/shared/defaults.ts";
import { routePermission } from "../src/lib/shared/roles.ts";
import { contactFreshness, freshnessLabel } from "../src/lib/shared/clients.ts";
import { emptyMetrics, signalsFor } from "../src/lib/shared/stats.ts";

const analysis = (patch = {}) => ({ ...PENDING_ANALYSIS, verdict: "buy", repairMinUsd: 1000, repairMaxUsd: 2000, ...patch });
const cost = (patch = {}) => ({ marketPriceUsd: 20000, maxBidUsd: 9000, totalMinUsd: 15000, totalMaxUsd: 16000, ...patch });
const lot = { bidUsd: 5000 };

test("compareBest marks the extreme only when values differ", () => {
  assert.deepEqual([...compareBest([3, 1, 2], "min")], [1]);
  assert.deepEqual([...compareBest([3, 5, 5], "max")], [1, 2]);
  assert.equal(compareBest([2, 2], "max").size, 0);
  assert.equal(compareBest([2, null], "max").size, 0);
  assert.equal(compareBest([1, 9], "none").size, 0);
});

test("decision: next action follows verdict, max bid and missing photos", () => {
  assert.match(decide({ analysis: analysis({ verdict: "avoid" }), lot, overrides: {} }, cost()).next, /^Не ставити/);
  assert.match(decide({ analysis: analysis(), lot, overrides: {} }, cost({ maxBidUsd: null })).next, /вигоди не буде/);
  assert.match(decide({ analysis: analysis(), lot, overrides: { bidUsd: 12000 } }, cost()).next, /не підвищувати/);
  assert.match(decide({ analysis: analysis({ verdict: "caution", missingViews: ["Фото днища"] }), lot, overrides: {} }, cost()).next, /днища/);
  assert.match(decide({ analysis: analysis(), lot, overrides: {} }, cost()).next, /^Ставити до 9/);
  assert.match(decide({ analysis: analysis(), lot, overrides: {} }, cost({ marketPriceUsd: 0 })).next, /ціну на ринку/);
});

test("main risk prefers structure, then airbags, then red flags", () => {
  assert.equal(mainRisk({ analysis: analysis({ structuralRisk: "high", structuralRiskNote: "Лонжерон" }) }).text, "Лонжерон");
  assert.equal(mainRisk({ analysis: analysis({ structuralRisk: "low", airbagAssessment: "deployed", airbagNote: "" }) }).tone, "bad");
  assert.equal(mainRisk({ analysis: analysis({ structuralRisk: "low", airbagAssessment: "not_deployed", redFlags: ["", "Пробіг"] }) }).text, "Пробіг");
  assert.equal(mainRisk({ analysis: analysis({ structuralRisk: "low", airbagAssessment: "not_deployed", redFlags: [] }) }).tone, "good");
});

test("accuracy compares AI and expert against the actual repair", () => {
  const base = { id: "a", lot: { year: 2019, make: "BMW", model: "X5" }, authorName: "Тарас" };
  assert.equal(accuracyRow({ ...base, analysis: analysis(), expert: null, actualRepair: null }), null);
  const row = accuracyRow({ ...base, analysis: analysis(), expert: { repairMinUsd: 1800, repairMaxUsd: 2200 }, actualRepair: { usd: 2000, note: "", at: "2026-11-01", by: "" } });
  assert.equal(Math.round(row.aiErrorPct), -25);
  assert.equal(row.aiInRange, true);
  assert.equal(row.expertErrorPct, 0);
  const s = accuracySummary([
    { ...base, analysis: analysis(), expert: null, actualRepair: { usd: 2000, at: "2026-11-01" } },
    { ...base, id: "b", analysis: analysis(), expert: null, actualRepair: { usd: 1000, at: "2026-11-02" } },
  ]);
  assert.equal(s.count, 2);
  assert.equal(s.rows[0].id, "b");
  assert.equal(Math.round(s.aiMeanAbsPct), 38);
  assert.equal(s.expertMeanAbsPct, null);
});

test("templates: sanitized, defaults when empty, variables filled", () => {
  assert.ok(templatesOf([]).length >= 3);
  const clean = sanitizeTemplates([{ id: "a b", title: " Привіт ", body: "Текст" }, { title: "", body: "x" }, { id: "a b", title: "Ще", body: "Y" }, 5]);
  assert.equal(clean.length, 2);
  assert.equal(clean[0].id, "ab");
  assert.notEqual(clean[0].id, clean[1].id);
  assert.equal(sanitizeTemplates("nope").length, 0);
  assert.equal(fillTemplate("Привіт, {name}! {report} Бюджет {budget} .", { name: "Олег", report: "", budget: "20 000 $" }), "Привіт, Олег! Бюджет 20 000 $.");
  assert.equal(fillTemplate("{unknown} {name}", { name: "Ія" }), "{unknown} Ія");
});

test("prefs default to on, goals fall back to company", () => {
  const p = normalizePrefs({ notify: { push: false }, goals: { analyses: "x", contacts: 12.4, deals: -3 } });
  assert.deepEqual(p.notify, { telegram: true, push: false, digest: true });
  assert.deepEqual(p.goals, { analyses: 0, contacts: 12, deals: 0 });
  assert.deepEqual(goalsFor(normalizePrefs(null), { goalAnalyses: 30, goalContacts: 60, goalDeals: 3 }), { analyses: 30, contacts: 60, deals: 3 });
});

test("cost line explanations", () => {
  const ctx = { overrides: { oceanUsd: 900 }, repairSource: "ai", marketPl: false };
  assert.match(lineWhy({ key: "ocean", editable: "oceanUsd" }, ctx), /вручну/);
  assert.match(lineWhy({ key: "portUa", editable: "portUaUsd" }, ctx), /налаштувань/);
  assert.match(lineWhy({ key: "duty" }, ctx), /Митного/);
  assert.match(lineWhy({ key: "repair" }, ctx), /ШІ/);
  assert.equal(repairSourceOf({}, null), "ai");
  assert.equal(repairSourceOf({ repairMinUsd: 1000, repairMaxUsd: 2000 }, { repairMinUsd: 2000, repairMaxUsd: 1000 }), "expert");
  assert.equal(repairSourceOf({ repairMinUsd: 1000, repairMaxUsd: 2500 }, { repairMinUsd: 2000, repairMaxUsd: 1000 }), "manual");
});

test("end of local day and month start respect the time zone", () => {
  const now = new Date("2026-12-02T20:30:00Z");
  assert.equal(endOfDayIn("Europe/Kyiv", now).toISOString(), "2026-12-02T21:59:59.000Z");
  assert.equal(endOfDayIn("Europe/Warsaw", now).toISOString(), "2026-12-02T22:59:59.000Z");
  assert.equal(monthStartIn("Europe/Kyiv", new Date("2026-12-31T23:30:00Z")).toISOString(), "2026-12-31T22:00:00.000Z");
  assert.equal(monthStartIn("Europe/Kyiv", new Date("2026-12-15T10:00:00Z")).toISOString(), "2026-11-30T22:00:00.000Z");
});

test("auto-pick builds filters from the client wish", () => {
  assert.equal(wishFilters({ cars: "", yearFrom: 0, yearTo: 0, maxMileageKm: 0 }), null);
  const f = wishFilters({ cars: "BMW X5, Audi Q7", yearFrom: 2018, yearTo: 2021, maxMileageKm: 160934 });
  assert.equal(f.make, "BMW");
  assert.equal(f.model, "X5");
  assert.equal(f.maxMiles, 100000);
  assert.equal(lotKey({ auction: "Copart", lotNumber: "123" }), "Copart:123");
});

test("new pages have the right permissions", () => {
  assert.equal(routePermission("/compare"), "reports");
  assert.equal(routePermission("/sales"), "clients");
  assert.equal(routePermission("/me"), null);
  assert.equal(routePermission("/r/abc"), null);
});


test("contact freshness marks clients the manager has not touched", () => {
  const now = Date.parse("2026-12-02T15:00:00Z");
  const c = (lastContactAt, status = "searching", createdAt = "2026-11-20T10:00:00Z") => contactFreshness({ lastContactAt, createdAt, status }, now);
  assert.equal(c(null).level, "never");
  assert.equal(c(null).days, 12);
  assert.equal(c("2026-12-02T09:00:00Z").level, "today");
  assert.equal(c("2026-12-01T09:00:00Z").level, "fresh");
  assert.equal(c("2026-11-28T09:00:00Z").level, "aging");
  assert.equal(c("2026-11-20T09:00:00Z").level, "stale");
  assert.equal(c("2026-11-20T09:00:00Z", "bought"), null);
  assert.match(freshnessLabel(c("2026-11-20T09:00:00Z")), /12/);
  const base = { id: "u", name: "A", email: "", role: "manager", active: true, teamId: null, teamName: null, lastSeen: "2026-12-01T12:00:00Z", lastLogin: null, cur: emptyMetrics(), prev: emptyMetrics(), overdue: 0, stale: 3, openClients: 0, avgDaysToBuy: null };
  assert.deepEqual(signalsFor(base, now), ["stale"]);
});

test("a missed call is an attempt, not a contact", async () => {
  const { noAnswerSince, EVENT_KINDS, INTERACTION_KINDS } = await import("../src/lib/shared/clients.ts");
  assert.ok(EVENT_KINDS.includes("missed"));
  assert.ok(!INTERACTION_KINDS.includes("missed") && !INTERACTION_KINDS.includes("note"));
  assert.equal(noAnswerSince({ lastContactAt: "2026-12-01T10:00:00Z", lastAttemptAt: "2026-12-02T10:00:00Z" }), "2026-12-02T10:00:00Z");
  assert.equal(noAnswerSince({ lastContactAt: "2026-12-02T11:00:00Z", lastAttemptAt: "2026-12-02T10:00:00Z" }), null);
  assert.equal(noAnswerSince({ lastContactAt: null, lastAttemptAt: null }), null);
});

test("deal outcome is validated and only kept for closed stages", async () => {
  const { normalizeOutcome, outcomeKindFor } = await import("../src/lib/shared/outcome.ts");
  const now = Date.parse("2026-12-02T12:00:00Z");
  assert.equal(normalizeOutcome(null), null);
  assert.equal(normalizeOutcome({ kind: "bought" }), null);
  const b = normalizeOutcome({ kind: "bought", car: " 2019 BMW X5 ", reportId: "r1", priceUsd: 31000.4, at: "2026-12-01T10:00:00Z", note: "ok" }, now);
  assert.deepEqual(b, { kind: "bought", car: "2019 BMW X5", reportId: "r1", priceUsd: 31000, at: "2026-12-01T10:00:00.000Z", note: "ok" });
  assert.equal(normalizeOutcome({ kind: "bought", car: "X", priceUsd: -5, at: "2030-01-01" }, now).priceUsd, 0);
  assert.equal(normalizeOutcome({ kind: "bought", car: "X", at: "2030-01-01" }, now).at, new Date(now).toISOString());
  assert.equal(normalizeOutcome({ kind: "lost", reason: "nope" }, now).reason, "other");
  assert.equal(normalizeOutcome({ kind: "lost", reason: "outbid" }, now).reason, "outbid");
  assert.equal(outcomeKindFor("delivered"), "bought");
  assert.equal(outcomeKindFor("lost"), "lost");
  assert.equal(outcomeKindFor("options"), null);
});

test("sales: sold, not sold cars, conversion per manager", async () => {
  const { salesMembers, salesTotals, reasonCounts, notSoldOf } = await import("../src/lib/shared/sales.ts");
  const people = [{ id: "a", name: "Ігор", role: "manager", teamName: null }, { id: "b", name: "Марта", role: "manager", teamName: null }];
  const counts = { analyzed: new Map([["a", 10], ["b", 4]]), offered: new Map([["a", 6], ["b", 3]]), open: new Map([["a", 2]]), stale: new Map([["b", 1]]) };
  const deals = [
    { ownerId: "a", clientId: "c1", clientName: "", ownerName: "", car: "BMW", reportId: "r1", priceUsd: 30000, at: "", days: 20, offered: 3 },
    { ownerId: "a", clientId: "c2", clientName: "", ownerName: "", car: "Audi", reportId: null, priceUsd: 20000, at: "", days: 10, offered: 2 },
  ];
  const lost = [{ ownerId: "b", clientId: "c3", clientName: "", ownerName: "", reason: "price", note: "", at: "", days: 5, offered: 2, contacts: 4 }];
  assert.equal(notSoldOf({ offered: 3, reportId: "r1" }), 2);
  assert.equal(notSoldOf({ offered: 0, reportId: "r1" }), 0);
  const m = salesMembers(people, counts, deals, lost);
  assert.equal(m[0].id, "a");
  assert.deepEqual([m[0].sold, m[0].notSold, m[0].revenueUsd, m[0].daysToDeal], [2, 4, 50000, 15]);
  assert.deepEqual([m[1].sold, m[1].lost, m[1].notSold, m[1].stale], [0, 1, 2, 1]);
  const tot = salesTotals(m, deals);
  assert.equal(tot.conversionPct, 67);
  assert.equal(tot.carsPerDeal, 2.5);
  assert.equal(tot.notSold, 6);
  assert.deepEqual(reasonCounts([{ reason: "price" }, { reason: "outbid" }, { reason: "price" }]), [["price", 2], ["outbid", 1]]);
  assert.equal(salesTotals([], []).conversionPct, null);
});
