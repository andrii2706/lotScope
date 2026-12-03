import test from "node:test";
import assert from "node:assert/strict";
import { firstName, funnelCounts, goalShare, greeting, staleClients, stepTiming } from "../src/lib/shared/today.ts";
import { homeFor, routePermission } from "../src/lib/shared/roles.ts";

const NOW = Date.parse("2026-12-02T12:00:00Z");
const day = 86_400_000;
const client = (id, status, lastDaysAgo, createdDaysAgo = 30) => ({
  id,
  name: id,
  status,
  createdAt: new Date(NOW - createdDaysAgo * day).toISOString(),
  lastContactAt: lastDaysAgo === null ? null : new Date(NOW - lastDaysAgo * day).toISOString(),
});

test("stale clients: only open ones, oldest first, never-contacted included", () => {
  const list = [client("a", "searching", 9), client("b", "options", 2), client("c", "bought", 40), client("d", "new", null, 12), client("e", "bidding", 20)];
  const out = staleClients(list, NOW);
  assert.deepEqual(out.map((s) => s.client.id), ["e", "d", "a"]);
  assert.equal(out.find((s) => s.client.id === "d").never, true);
  assert.equal(out.find((s) => s.client.id === "a").days, 9);
});

test("funnel counts open stages in order", () => {
  const list = [client("a", "new", 1), client("b", "new", 1), client("c", "bidding", 1), client("d", "lost", 1)];
  assert.deepEqual(funnelCounts(list), [
    { status: "new", count: 2 },
    { status: "searching", count: 0 },
    { status: "options", count: 0 },
    { status: "bidding", count: 1 },
  ]);
});

test("step timing marks overdue steps with full days late", () => {
  assert.deepEqual(stepTiming(new Date(NOW + 3600_000).toISOString(), NOW), { late: false, days: 0 });
  assert.deepEqual(stepTiming(new Date(NOW - 3600_000).toISOString(), NOW), { late: true, days: 0 });
  assert.deepEqual(stepTiming(new Date(NOW - 2.5 * day).toISOString(), NOW), { late: true, days: 2 });
  assert.deepEqual(stepTiming("not a date", NOW), { late: false, days: 0 });
});

test("greeting, first name and goal share", () => {
  assert.equal(greeting(8), "Доброго ранку");
  assert.equal(greeting(14), "Доброго дня");
  assert.equal(greeting(22), "Доброго вечора");
  assert.equal(greeting(3), "Доброго вечора");
  assert.equal(firstName("  Ігор Менеджер "), "Ігор");
  assert.equal(goalShare(1, 3), 1 / 3);
  assert.equal(goalShare(5, 3), 1);
  assert.equal(goalShare(2, 0), 0);
});

test("today page is the home of people who work with clients", () => {
  assert.equal(routePermission("/today"), "clients");
  assert.equal(homeFor("user"), "/today");
  assert.equal(homeFor("expert"), "/expert");
});
