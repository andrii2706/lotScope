import test from "node:test";
import assert from "node:assert/strict";
import { contactLinks, isOverdue, normalizeWish, searchHrefFromWish, splitCar, wishSummary } from "../src/lib/shared/clients.ts";
import { bucketKeys, conversionPct, deltaPct, emptyMetrics, periodRange, signalsFor, toCsv } from "../src/lib/shared/stats.ts";
import { can, routePermission } from "../src/lib/shared/roles.ts";
import { clientScopeSql } from "../src/lib/server/clients.ts";

test("wish is cleaned: years swapped, junk dropped, bad deadline removed", () => {
  const w = normalizeWish({ cars: "  BMW X5, Audi Q7 ", yearFrom: 2021, yearTo: "2018", budgetUsd: -5, maxMileageKm: "120000", deadline: "next week", fuel: 5 });
  assert.equal(w.cars, "BMW X5, Audi Q7");
  assert.equal(w.yearFrom, 2018);
  assert.equal(w.yearTo, 2021);
  assert.equal(w.budgetUsd, 0);
  assert.equal(w.maxMileageKm, 120000);
  assert.equal(w.deadline, "");
  assert.equal(w.fuel, "");
  assert.equal(normalizeWish(null).cars, "");
  assert.equal(normalizeWish({ deadline: "2027-03-01" }).deadline, "2027-03-01");
});

test("first car of the wish is split into make and model", () => {
  assert.deepEqual(splitCar("BMW X5, Audi Q7"), { make: "BMW", model: "X5" });
  assert.deepEqual(splitCar("Land Rover Range Rover Sport"), { make: "Land Rover", model: "Range Rover Sport" });
  assert.deepEqual(splitCar("tesla model 3"), { make: "Tesla", model: "model 3" });
  assert.deepEqual(splitCar(""), { make: "", model: "" });
});

test("search link carries the wish and the client", () => {
  const href = searchHrefFromWish(normalizeWish({ cars: "Toyota RAV4", yearFrom: 2019, yearTo: 2021, maxMileageKm: 100000 }), "c1");
  const p = new URL(href, "http://x").searchParams;
  assert.equal(p.get("make"), "Toyota");
  assert.equal(p.get("model"), "RAV4");
  assert.equal(p.get("yearFrom"), "2019");
  assert.equal(p.get("maxMiles"), "62000");
  assert.equal(p.get("client"), "c1");
  assert.equal(wishSummary(normalizeWish({ cars: "Toyota RAV4", yearFrom: 2019, yearTo: 2021 })), "Toyota RAV4 · 2019–2021");
});

test("contact links for phone, telegram handle and email", () => {
  const links = contactLinks({ phone: "+380 (67) 123-45-67", email: "a@b.ua", messenger: "@oleg_auto" });
  const by = Object.fromEntries(links.map((l) => [l.kind, l.href]));
  assert.equal(by.phone, "tel:+380671234567");
  assert.equal(by.viber, "viber://chat?number=%2B380671234567");
  assert.equal(by.whatsapp, "https://wa.me/380671234567");
  assert.equal(by.telegram, "https://t.me/oleg_auto");
  assert.equal(by.email, "mailto:a@b.ua");
  assert.equal(contactLinks({ phone: "12", email: "nope", messenger: "" }).length, 0);
  assert.equal(contactLinks({ phone: "+48 600 100 200", email: "", messenger: "" }).find((l) => l.kind === "telegram")?.href, "https://t.me/+48600100200");
});

test("overdue only for open steps in the past", () => {
  const now = Date.parse("2026-12-02T12:00:00Z");
  assert.equal(isOverdue("2026-12-02T11:00:00Z", false, now), true);
  assert.equal(isOverdue("2026-12-02T11:00:00Z", true, now), false);
  assert.equal(isOverdue("2026-12-03T11:00:00Z", false, now), false);
  assert.equal(isOverdue(null, false, now), false);
});

test("period ranges, buckets and previous period", () => {
  const now = Date.parse("2026-12-02T15:00:00Z");
  const week = periodRange("7d", now);
  assert.equal(week.bucket, "day");
  assert.equal(week.from, "2026-11-26T00:00:00.000Z");
  assert.equal(bucketKeys(week).length, 7);
  assert.equal(Date.parse(week.from) - Date.parse(week.prevFrom), Date.parse(week.to) - Date.parse(week.from));
  const year = periodRange("12m", now);
  assert.equal(year.bucket, "month");
  assert.equal(year.from, "2026-01-01T00:00:00.000Z");
  assert.deepEqual(bucketKeys(year).slice(0, 2), ["2026-01-01", "2026-02-01"]);
  assert.equal(bucketKeys(year).length, 12);
  const quarter = periodRange("90d", now);
  assert.equal(quarter.bucket, "week");
  assert.equal(new Date(quarter.from).getUTCDay(), 1);
  assert.ok(bucketKeys(quarter).every((k) => new Date(`${k}T00:00:00Z`).getUTCDay() === 1));
});

test("deltas, conversion and csv", () => {
  assert.equal(deltaPct(15, 10), 50);
  assert.equal(deltaPct(5, 10), -50);
  assert.equal(deltaPct(3, 0), null);
  assert.equal(deltaPct(0, 0), 0);
  assert.equal(conversionPct(2, 8), 25);
  assert.equal(conversionPct(1, 0), null);
  assert.equal(toCsv([["Ім'я", "a,b"], ['x"y', 3]]), 'Ім\'я,"a,b"\n"x""y",3');
});

test("signals for a member", () => {
  const now = Date.parse("2026-12-02T12:00:00Z");
  const base = { id: "u", name: "A", email: "", role: "manager", active: true, teamId: null, teamName: null, lastSeen: "2026-12-01T12:00:00Z", lastLogin: null, cur: emptyMetrics(), prev: emptyMetrics(), overdue: 0, openClients: 0, avgDaysToBuy: null };
  assert.deepEqual(signalsFor(base, now), []);
  assert.deepEqual(signalsFor({ ...base, lastSeen: "2026-11-20T12:00:00Z" }, now), ["idle"]);
  assert.deepEqual(signalsFor({ ...base, cur: { ...emptyMetrics(), analyses: 5 } }, now), ["noSaves"]);
  assert.deepEqual(signalsFor({ ...base, overdue: 2 }, now), ["overdue"]);
  assert.deepEqual(signalsFor({ ...base, cur: { ...emptyMetrics(), analyses: 1, saved: 1 }, prev: { ...emptyMetrics(), analyses: 10 } }, now), ["drop"]);
  assert.deepEqual(signalsFor({ ...base, active: false, overdue: 3 }, now), []);
});

test("clients permission and route", () => {
  for (const role of ["admin", "lead", "manager", "user"]) assert.ok(can({ role }, "clients"), role);
  assert.equal(can({ role: "expert" }, "clients"), false);
  assert.ok(can({ role: "manager" }, "activity"));
  assert.equal(routePermission("/clients"), "clients");
  assert.equal(routePermission("/clients/abc"), "clients");
  assert.match(clientScopeSql("c", 3), /c\.owner_id = \$4/);
});
