import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSource, sourceKey, sourceLabel, sourceRows } from "../src/lib/shared/sources.ts";
import { messageChannels, messageLink, telegramHandle } from "../src/lib/shared/messages.ts";
import { channelCounts, isChannel, kindOfChannel, INTERACTION_SQL } from "../src/lib/shared/clients.ts";
import { activeGroups, filterLots, gearOf, driveOf, keysOf, normalizeFilters, sortLots, titleGroup } from "../src/lib/shared/search.ts";

test("client sources: ids, legacy free text and custom text", () => {
  assert.equal(sourceKey("instagram"), "instagram");
  assert.equal(sourceKey("Instagram"), "instagram");
  assert.equal(sourceKey("Рекомендація від Олега"), "referral");
  assert.equal(sourceKey("OLX"), "olx");
  assert.equal(sourceKey("auto.ria"), "autoria");
  assert.equal(sourceKey("Виставка у Львові"), "other");
  assert.equal(sourceKey(""), "");
  assert.equal(normalizeSource(" Instagram "), "instagram");
  assert.equal(normalizeSource("Виставка у Львові"), "Виставка у Львові");
  assert.equal(normalizeSource(42), "");
  assert.equal(sourceLabel("referral"), "Рекомендація");
  assert.equal(sourceLabel("Виставка у Львові"), "Виставка у Львові");
});

test("source rows count clients, deals and revenue per source", () => {
  const rows = sourceRows([
    { source: "instagram", status: "bought", priceUsd: 30000 },
    { source: "Instagram", status: "new" },
    { source: "referral", status: "lost" },
    { source: "", status: "searching" },
  ]);
  assert.deepEqual(rows[0], { source: "instagram", clients: 2, bought: 1, lost: 0, revenueUsd: 30000 });
  assert.equal(rows.find((r) => r.source === "referral").lost, 1);
  assert.equal(rows.find((r) => r.source === "other").clients, 1);
});

test("message links per channel", () => {
  const c = { phone: "+380 67 123 45 67", messenger: "@oleg_p", email: "oleg@example.com" };
  assert.deepEqual(messageChannels(c), ["telegram", "viber", "whatsapp", "sms", "email", "instagram"]);
  assert.deepEqual(messageChannels({ phone: "", messenger: "", email: "" }), ["instagram"]);
  assert.equal(telegramHandle("@oleg_p"), "oleg_p");
  assert.equal(messageLink("whatsapp", c, "Привіт").href, "https://wa.me/380671234567?text=%D0%9F%D1%80%D0%B8%D0%B2%D1%96%D1%82");
  assert.deepEqual(messageLink("telegram", c, "x"), { href: "https://t.me/oleg_p", copy: true });
  assert.equal(messageLink("telegram", { ...c, messenger: "" }, "x").href, "https://t.me/+380671234567");
  assert.equal(messageLink("viber", c, "x").copy, true);
  assert.equal(messageLink("sms", c, "a b").href, "sms:+380671234567?&body=a%20b");
  assert.equal(messageLink("email", c, "Текст", "Авто Імпорт").href.startsWith("mailto:oleg@example.com?subject="), true);
  assert.equal(messageLink("whatsapp", { phone: "123", messenger: "", email: "" }, "x"), null);
});

test("contact channels and counts", () => {
  assert.equal(isChannel("viber"), true);
  assert.equal(isChannel("fax"), false);
  assert.equal(kindOfChannel("phone"), "call");
  assert.equal(kindOfChannel("sms"), "sms");
  assert.match(INTERACTION_SQL, /'instagram'/);
  assert.deepEqual(channelCounts([{ kind: "call" }, { kind: "viber" }, { kind: "call" }, { kind: "note" }, { kind: "missed" }]), [
    { kind: "call", count: 2 },
    { kind: "viber", count: 1 },
    { kind: "missed", count: 1 },
  ]);
});

const base = {
  make: "BMW", model: "", yearFrom: 0, yearTo: 0, minMiles: 0, maxMiles: 0, maxBidUsd: 0, auction: "all", damages: [], excludeDamages: [],
  excludeFlood: false, excludeDeployed: false, runDriveOnly: false, titles: [], withinDays: 0, location: "", buyNowOnly: false,
  fuels: [], drives: [], transmission: "", keysOnly: false, sort: "date",
};
const NOW = Date.parse("2026-12-03T12:00:00Z");
const lot = (o) => ({
  auction: "Copart", lotNumber: "1", vin: "", year: 2019, make: "BMW", model: "X5", primaryDamage: "Front End", secondaryDamage: "", titleType: "Salvage (TX)",
  runStatus: "Run & Drive", airbags: "", odometer: 40000, location: "TX - Houston", auctionDate: "2026-12-04T15:00:00Z", currentBidUsd: 9000, buyNowUsd: 0,
  photo: "", url: "", fuel: "", drive: "", transmission: "", keys: null, ...o,
});

test("lot field parsing for the new filters", () => {
  assert.equal(titleGroup("Salvage Certificate (TX)"), "salvage");
  assert.equal(titleGroup("Clean Title"), "clean");
  assert.equal(titleGroup("Rebuilt"), "rebuilt");
  assert.equal(titleGroup("Certificate of Destruction"), "parts");
  assert.equal(driveOf("All Wheel Drive"), "awd");
  assert.equal(driveOf("Rear-wheel drive"), "rwd");
  assert.equal(gearOf("AUTOMATIC"), "auto");
  assert.equal(gearOf("Manual"), "manual");
  assert.equal(keysOf("YES"), true);
  assert.equal(keysOf("No"), false);
  assert.equal(keysOf(""), null);
});

test("new search filters and sorting", () => {
  const lots = [
    lot({ lotNumber: "a" }),
    lot({ lotNumber: "b", titleType: "Clean", location: "CA - Fresno", odometer: 9000, auctionDate: "2026-12-20T15:00:00Z", currentBidUsd: 5000, buyNowUsd: 14000, keys: false, fuel: "diesel", drive: "rwd" }),
    lot({ lotNumber: "c", primaryDamage: "Burn - Engine", year: 2021, transmission: "manual" }),
  ];
  const ids = (f) => filterLots(lots, normalizeFilters({ ...base, ...f }), false, NOW).map((l) => l.lotNumber);
  assert.deepEqual(ids({ titles: ["clean"] }), ["b"]);
  assert.deepEqual(ids({ withinDays: 3 }), ["a", "c"]);
  assert.deepEqual(ids({ location: "tx" }), ["a", "c"]);
  assert.deepEqual(ids({ minMiles: 10000 }), ["a", "c"]);
  assert.deepEqual(ids({ buyNowOnly: true }), ["b"]);
  assert.deepEqual(ids({ keysOnly: true }), ["a", "c"]);
  assert.deepEqual(ids({ fuels: ["petrol"] }), ["a", "c"]);
  assert.deepEqual(ids({ drives: ["awd"] }), ["a", "c"]);
  assert.deepEqual(ids({ transmission: "auto" }), ["a", "b"]);
  assert.deepEqual(ids({ excludeDamages: ["Burn"] }), ["a", "b"]);
  assert.deepEqual(sortLots(lots, "bid").map((l) => l.lotNumber), ["b", "a", "c"]);
  assert.deepEqual(sortLots(lots, "year").map((l) => l.lotNumber)[0], "c");
  assert.deepEqual(sortLots(lots, "miles").map((l) => l.lotNumber)[0], "b");
  assert.deepEqual(activeGroups(normalizeFilters({ ...base, titles: ["clean"], keysOnly: true })), ["keys", "title"]);
});

import { clientChanges, changeValue, fieldLabel } from "../src/lib/shared/clientDiff.ts";
import { actionsMatching, auditGroupOf } from "../src/lib/shared/auditLabels.ts";
import { can } from "../src/lib/shared/roles.ts";

const person = (o = {}) => ({
  name: "Олег", phone: "+380671234567", email: "", messenger: "", source: "instagram", channel: "", note: "", status: "new", ownerName: "Ігор",
  wish: { cars: "BMW X5", yearFrom: 2018, yearTo: 2020, budgetUsd: 30000, maxMileageKm: 0, fuel: "", transmission: "", drive: "", damage: "", deadline: "", note: "" },
  outcome: null, ...o,
});

test("client changes list only the fields that changed, with raw values", () => {
  const before = person();
  const after = person({ phone: "+380501112233", status: "options", ownerName: "Марта", wish: { ...before.wish, budgetUsd: 35000, fuel: "diesel" } });
  assert.deepEqual(clientChanges(before, after), [
    { field: "phone", from: "+380671234567", to: "+380501112233" },
    { field: "status", from: "new", to: "options" },
    { field: "owner", from: "Ігор", to: "Марта" },
    { field: "budget", from: "30000", to: "35000" },
    { field: "fuel", from: "", to: "diesel" },
  ]);
  assert.deepEqual(clientChanges(before, before), []);
  const created = clientChanges(null, before);
  assert.ok(created.some((c) => c.field === "name" && c.from === "" && c.to === "Олег"));
  const removed = clientChanges(before, null);
  assert.ok(removed.every((c) => c.to === ""));
  const deal = clientChanges(before, person({ status: "bought", outcome: { kind: "bought", car: "2019 BMW X5", reportId: null, priceUsd: 31500, at: "", note: "" } }));
  assert.equal(deal.find((c) => c.field === "outcome").to, "bought|2019 BMW X5|31500");
});

test("change values are shown with labels", () => {
  assert.equal(fieldLabel("status"), "Етап");
  assert.equal(changeValue("status", "options"), "Підібрано варіанти");
  assert.equal(changeValue("source", "referral"), "Рекомендація");
  assert.equal(changeValue("fuel", "diesel"), "Дизель");
  assert.equal(changeValue("budget", "35000").replace(/\s/g, " "), "35 000 $");
  assert.equal(changeValue("years", "2018-"), "2018 – …");
  assert.equal(changeValue("contact", "viber"), "Viber");
  assert.equal(changeValue("outcome", "lost|price|дорого"), "Відмовився · Дорого, не вклався в бюджет · дорого");
  assert.equal(changeValue("phone", ""), "—");
});

test("audit groups, search by action label and who may read the log", () => {
  assert.equal(auditGroupOf("client_update"), "clients");
  assert.equal(auditGroupOf("report_client"), "clients");
  assert.equal(auditGroupOf("analyze"), "reports");
  assert.equal(auditGroupOf("user_role"), "team");
  assert.equal(auditGroupOf("login_failed"), "access");
  assert.equal(auditGroupOf("settings"), "settings");
  assert.ok(actionsMatching("видалено").includes("client_delete"));
  assert.equal(can({ role: "admin" }, "audit"), true);
  assert.equal(can({ role: "lead" }, "audit"), true);
  assert.equal(can({ role: "manager" }, "audit"), false);
  assert.equal(can({ role: "expert" }, "audit"), false);
});
