import { test } from "node:test";
import assert from "node:assert/strict";
import {
  accuracyCsvRows,
  accuracyReport,
  accuracyRow,
  actualDueDays,
  benchmarkCsvRows,
  benchmarkRows,
  biasOf,
  errorStats,
  errorTone,
  groupErrors,
  median,
  periodStart,
} from "../src/lib/shared/accuracy.ts";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-17T10:00:00Z");
const ago = (days) => new Date(NOW - days * DAY).toISOString();

function row({ id = "r", make = "Toyota", damage = "FRONT END", min = 1000, max = 2000, actual = 1500, expert = null, at = ago(10) } = {}) {
  return accuracyRow({
    id,
    lot: { year: 2020, make, model: "Camry", primaryDamage: damage },
    analysis: { repairMinUsd: min, repairMaxUsd: max },
    expert: expert ? { repairMinUsd: expert[0], repairMaxUsd: expert[1] } : null,
    actualRepair: { usd: actual, note: "", at, by: "" },
    authorId: "u1",
    authorName: "Максим",
  });
}

test("median handles odd, even and empty lists", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([]), null);
});

test("error stats: median of absolute errors, shares within 25 and 40 percent, signed bias", () => {
  const s = errorStats([-10, 20, -30, 50]);
  assert.equal(s.count, 4);
  assert.equal(s.medianAbsPct, 25);
  assert.equal(s.within25Pct, 50);
  assert.equal(s.within40Pct, 75);
  assert.equal(s.biasPct, 5);
  assert.deepEqual(errorStats([]), { count: 0, medianAbsPct: null, within25Pct: null, within40Pct: null, biasPct: null });
});

test("bias needs more than 3 percent to count as over or under", () => {
  assert.equal(biasOf(null), null);
  assert.equal(biasOf(3), "exact");
  assert.equal(biasOf(-3.5), "under");
  assert.equal(biasOf(9), "over");
});

test("row keeps ranges, make and damage, and error tone follows the range", () => {
  const r = row({ min: 1000, max: 2000, actual: 2500, expert: [2000, 3000] });
  assert.equal(r.make, "Toyota");
  assert.equal(r.damage, "FRONT END");
  assert.equal(r.aiMinUsd, 1000);
  assert.equal(r.expertMaxUsd, 3000);
  assert.equal(r.expertErrorPct, 0);
  assert.equal(r.aiInRange, false);
  assert.equal(Math.round(r.aiErrorPct), -40);
  assert.equal(errorTone(r), "far");
  assert.equal(errorTone(row({ actual: 1500 })), "in");
  assert.equal(errorTone(row({ min: 1000, max: 1200, actual: 1300 })), "near");
  assert.equal(row({ actual: 0 }), null);
});

test("groups are case-insensitive, sorted by count and flag few reports", () => {
  const groups = groupErrors([row({ make: "BMW" }), row({ make: "bmw " }), row({ make: "BMW" }), row({ make: "Ford" })], (r) => r.make);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].label, "BMW");
  assert.equal(groups[0].count, 3);
  assert.equal(groups[0].few, false);
  assert.equal(groups[1].few, true);
});

test("report filters by period, compares with the previous one and AI against the expert", () => {
  const rows = [
    row({ id: "a", actual: 1500, at: ago(10), expert: [1400, 1600] }),
    row({ id: "b", actual: 1000, at: ago(40) }),
    row({ id: "c", actual: 3000, at: ago(120) }),
    row({ id: "d", actual: 3000, at: ago(400) }),
  ];
  const r = accuracyReport(rows, "90d", NOW);
  assert.deepEqual(r.rows.map((x) => x.id), ["a", "b"]);
  assert.equal(r.ai.count, 2);
  assert.equal(r.ai.medianAbsPct, 25);
  assert.equal(r.prevMedianAbsPct, 50);
  assert.equal(r.inRangePct, 100);
  assert.equal(r.versus.count, 1);
  assert.equal(r.versus.expert.medianAbsPct, 0);
  assert.equal(accuracyReport(rows, "all", NOW).rows.length, 4);
  assert.equal(accuracyReport(rows, "all", NOW).prevMedianAbsPct, null);
  assert.deepEqual(periodStart("all", NOW), { from: null, prevFrom: null });
});

test("actual repair is due 30 days after the purchase, only without a fact and not for demo reports", () => {
  assert.equal(actualDueDays({ boughtAt: ago(29), actualRepair: null, demo: false }, NOW), null);
  assert.equal(actualDueDays({ boughtAt: ago(41), actualRepair: null, demo: false }, NOW), 41);
  assert.equal(actualDueDays({ boughtAt: ago(41), actualRepair: { usd: 900 }, demo: false }, NOW), null);
  assert.equal(actualDueDays({ boughtAt: ago(41), actualRepair: null, demo: true }, NOW), null);
  assert.equal(actualDueDays({ boughtAt: null, actualRepair: null, demo: false }, NOW), null);
});

test("benchmark drops groups under the minimum of reports or companies and keeps no names", () => {
  const samples = [
    ...Array.from({ length: 5 }, (_, i) => ({ company: `c${i % 3}`, month: "2026-11", market: "ua", make: "Toyota", damage: "FRONT END", aiErrorPct: i * 10 })),
    ...Array.from({ length: 6 }, () => ({ company: "solo", month: "2026-12", market: "pl", make: "bmw", damage: "", aiErrorPct: 50 })),
  ];
  const rows = benchmarkRows(samples);
  assert.deepEqual(rows.map((r) => `${r.dimension}:${r.value}`), ["month:2026-11", "market:ua", "damage:FRONT END", "make:TOYOTA"]);
  assert.equal(rows[0].count, 5);
  assert.equal(rows[0].medianAbsPct, 20);
  const csv = benchmarkCsvRows(rows);
  assert.equal(csv[0][0], "dimension");
  assert.equal(csv.length, 5);
});

test("csv rows have one line per report with both errors", () => {
  const csv = accuracyCsvRows([row({ id: "a", actual: 2000, expert: [1800, 2200] })]);
  assert.equal(csv.length, 2);
  assert.equal(csv[0].length, csv[1].length);
  assert.equal(csv[1][9], -25);
  assert.equal(csv[1][11], 0);
});
