process.env.TZ = "UTC";
import { test } from "node:test";
import assert from "node:assert/strict";
import { activeGroups, airbagsOf, baseModel, clearGroup, filterLots, mapActiveLot, normalizeFilters, NO_FILTERS, providerOnly, saleFormatOf, startCodeOf, stateOf, titleGroup, titleStateOf, vehicleKindOf } from "../src/lib/shared/search.ts";
import { dateOptions, facetOptions, lotFacets, optionCount } from "../src/lib/shared/facets.ts";
import { wishFilters } from "../src/lib/shared/matches.ts";

const NOW = Date.parse("2026-10-12T12:00:00Z");

const raw = (o) => ({
  make: "BMW",
  model: "X5",
  year: 2020,
  history: [{ auction: "iaai", lot_number: o.lot, auction_date: "2026-10-12T20:00:00Z", odometer: 40000, current_bid: 7000, ...o.h }],
  ...o.r,
});

const lots = [
  raw({ lot: "1", r: { trim: "xDrive40i", vehicle_type: "SUV", body_style: "Sport Utility 4D", color: "Black", cylinders: 6 }, h: { primary_damage: "Front End", loss_type: "Collision", run_status: "Run & Drive", keys: "Yes", airbags: "Intact", title_type: "SALVAGE (TX)", location: "Houston, TX", acv: 52400, sale_type: "Live", buy_now_price: 9000, created_at: "2026-10-12T02:00:00Z" } }),
  raw({ lot: "2", r: { trim: "xDrive30d", model: "X6", vehicle_type: "SUV" }, h: { primary_damage: "FRONT END", loss_type: "Collision", run_status: "Starts", keys: "No", airbags: "Deployed", title_type: "Clear (NJ)", location: "NJ - Newark", acv: 44100, sale_type: "Timed", auction_date: "2026-10-14T18:00:00Z" } }),
  raw({ lot: "3", r: { trim: "xDrive40i" }, h: { primary_damage: "Side", run_status: "Stationary", title_type: "Non-Repairable", location: "Dallas, TX", auction_date: "2026-10-20T18:00:00Z" } }),
  raw({ lot: "4", h: { primary_damage: "Water/Flood", run_status: "Engine Start Program", title_type: "Bill of Sale", auction_date: "" } }),
].map(mapActiveLot);

const ids = (f) => filterLots(lots, { ...NO_FILTERS, ...f }, false, NOW).map((l) => l.lotNumber);

test("maps the extra lot fields tolerantly", () => {
  const [a, b, c, d] = lots;
  assert.equal(a.series, "xDrive40i");
  assert.equal(a.model, "X5 xDrive40i");
  assert.equal(baseModel(a), "X5");
  assert.equal(a.vehicleType, "SUV");
  assert.equal(a.lossType, "Collision");
  assert.equal(a.cylinders, 6);
  assert.equal(a.bodyStyle, "Sport Utility 4D");
  assert.equal(a.color, "Black");
  assert.equal(a.acvUsd, 52400);
  assert.equal(a.titleState, "TX");
  assert.equal(a.state, "TX");
  assert.equal(a.saleFormat, "live");
  assert.equal(a.startCode, "run_drive");
  assert.equal(a.listedAt, "2026-10-12T02:00:00Z");
  assert.equal(b.state, "NJ");
  assert.equal(b.saleFormat, "timed");
  assert.equal(c.vehicleType, "");
  assert.equal(c.lossType, "");
  assert.equal(c.acvUsd, 0);
  assert.equal(c.cylinders, 0);
  assert.equal(c.keys, null);
  assert.equal(d.startCode, "esp");
  assert.equal(d.state, "");
});

test("start codes, sale documents and other groups", () => {
  assert.equal(startCodeOf("Run & Drive"), "run_drive");
  assert.equal(startCodeOf("RUNS AND DRIVES"), "run_drive");
  assert.equal(startCodeOf("Starts"), "starts");
  assert.equal(startCodeOf("Engine Start Program"), "esp");
  assert.equal(startCodeOf("Stationary"), "stationary");
  assert.equal(startCodeOf("Won't Start"), "stationary");
  assert.equal(startCodeOf("Enhanced Vehicles"), "unknown");
  assert.equal(startCodeOf(""), "unknown");
  assert.equal(titleGroup("CLEAR (TX)"), "clean");
  assert.equal(titleGroup("Salvage Certificate"), "salvage");
  assert.equal(titleGroup("Rebuilt"), "rebuilt");
  assert.equal(titleGroup("Repairable"), "repairable");
  assert.equal(titleGroup("Non-Repairable"), "parts");
  assert.equal(titleGroup("NONREPAIRABLE"), "parts");
  assert.equal(titleGroup("Bill of Sale"), "billofsale");
  assert.equal(titleGroup(""), "");
  assert.equal(titleStateOf("SALVAGE (TX)"), "TX");
  assert.equal(titleStateOf("NJ - CERTIFICATE OF TITLE"), "NJ");
  assert.equal(titleStateOf("Salvage"), "");
  assert.equal(stateOf("TX - HOUSTON"), "TX");
  assert.equal(stateOf("Houston, TX 77001"), "TX");
  assert.equal(stateOf("Helsinki"), "");
  assert.equal(vehicleKindOf("Pickup Truck"), "pickup");
  assert.equal(vehicleKindOf("Automobile"), "car");
  assert.equal(vehicleKindOf("Motorcycle"), "moto");
  assert.equal(vehicleKindOf(""), "");
  assert.equal(airbagsOf("Not Deployed"), "intact");
  assert.equal(airbagsOf("Deployed"), "deployed");
  assert.equal(saleFormatOf("Timed Auction"), "timed");
  assert.equal(saleFormatOf(""), "");
});

test("facet counts ignore the section's own filter and hide fields nobody has", () => {
  const f = { ...NO_FILTERS, starts: ["run_drive"], damages: ["Front End"] };
  const start = facetOptions(lots, f, "start", NOW);
  assert.deepEqual(start.map((o) => [o.value, o.count]), [["run_drive", 1], ["starts", 1], ["stationary", 0], ["esp", 0]]);
  const damage = facetOptions(lots, f, "damage", NOW);
  assert.deepEqual(damage.map((o) => [o.label, o.count]), [["Front End", 1], ["Side", 0], ["Water/Flood", 0]]);
  const all = facetOptions(lots, NO_FILTERS, "damage", NOW);
  assert.deepEqual(all.map((o) => [o.label, o.count]), [["Front End", 2], ["Side", 1], ["Water/Flood", 1]]);
  const facets = lotFacets(lots, NO_FILTERS, NOW);
  assert.equal(facets.options.cylinders.length, 1);
  assert.equal(facets.options.fuel.length, 0);
  assert.equal(facets.options.loss[0].count, 2);
  assert.deepEqual(facets.options.title.map((o) => o.value), ["clean", "salvage", "parts", "billofsale"]);
  assert.deepEqual(facets.options.format.map((o) => [o.value, o.count]), [["live", 1], ["timed", 1], ["buynow", 1]]);
  assert.equal(facets.unknown.keys, 2);
  assert.equal(facets.acv, true);
  assert.equal(facets.listed, true);
  assert.equal(facets.fresh, 1);
  assert.equal(optionCount(facets, "keys", "yes"), 1);
  assert.deepEqual(dateOptions(lots, NO_FILTERS, NOW).map((o) => [o.value, o.count]), [["1", 1], ["3", 2], ["7", 2], ["0", 4]]);
  const noData = lotFacets([mapActiveLot({ make: "BMW", history: [{ lot_number: "9" }] })], NO_FILTERS, NOW);
  assert.equal(noData.options.start.length, 0);
  assert.equal(noData.options.date.length, 0);
  assert.equal(noData.miles, false);
  assert.equal(noData.listed, false);
});

test("new filters: missing data is dropped, except fuel, drive, gearbox, keys and airbags", () => {
  assert.deepEqual(ids({ starts: ["run_drive", "starts"] }), ["1", "2"]);
  assert.deepEqual(ids({ titles: ["parts", "billofsale"] }), ["3", "4"]);
  assert.deepEqual(ids({ losses: ["collision"] }), ["1", "2"]);
  assert.deepEqual(ids({ models: ["x6"] }), ["2"]);
  assert.deepEqual(ids({ series: ["XDRIVE40I"] }), ["1", "3"]);
  assert.deepEqual(ids({ kinds: ["suv"] }), ["1", "2"]);
  assert.deepEqual(ids({ titleStates: ["NJ"] }), ["2"]);
  assert.deepEqual(ids({ states: ["TX"] }), ["1", "3"]);
  assert.deepEqual(ids({ formats: ["buynow"] }), ["1"]);
  assert.deepEqual(ids({ formats: ["timed"] }), ["2"]);
  assert.deepEqual(ids({ withinDays: 1 }), ["1"]);
  assert.deepEqual(ids({ withinDays: 3 }), ["1", "2"]);
  assert.deepEqual(ids({ fresh: true }), ["1"]);
  assert.deepEqual(ids({ acvFrom: 45000 }), ["1"]);
  assert.deepEqual(ids({ acvTo: 45000 }), ["2"]);
  assert.deepEqual(ids({ cylinders: [6] }), ["1"]);
  assert.deepEqual(ids({ colors: ["black"] }), ["1"]);
  assert.deepEqual(ids({ damages: ["front end"] }), ["1", "2"]);
  assert.deepEqual(ids({ excludeFlood: true }), ["1", "2", "3"]);
  assert.deepEqual(ids({ keys: ["yes"] }), ["1", "3", "4"]);
  assert.deepEqual(ids({ keys: ["no"] }), ["2", "3", "4"]);
  assert.deepEqual(ids({ airbags: ["intact"] }), ["1", "3", "4"]);
  assert.deepEqual(ids({ years: [2020] }), ["1", "2", "3", "4"]);
  assert.deepEqual(ids({ years: [2019] }), []);
});

test("old filter fields migrate and groups clear", () => {
  const f = normalizeFilters({ make: "BMW", runDriveOnly: true, keysOnly: true, excludeDeployed: true, buyNowOnly: true, transmission: "auto", titles: ["clean", "bogus"], withinDays: 14, excludeFlood: false });
  assert.deepEqual(f.starts, ["run_drive"]);
  assert.deepEqual(f.keys, ["yes"]);
  assert.deepEqual(f.airbags, ["intact"]);
  assert.deepEqual(f.formats, ["buynow"]);
  assert.deepEqual(f.gears, ["auto"]);
  assert.deepEqual(f.titles, ["clean"]);
  assert.equal(f.withinDays, 14);
  assert.equal(normalizeFilters({}).excludeFlood, true);
  assert.deepEqual(activeGroups(f), ["start", "keys", "airbags", "title", "format", "date", "gear"]);
  assert.deepEqual(clearGroup(f, "start").starts, []);
  assert.equal(clearGroup({ ...f, minMiles: 5, maxMiles: 9 }, "miles").maxMiles, 0);
  const p = providerOnly({ ...f, model: "X5", yearFrom: 2019, auction: "IAAI" });
  assert.deepEqual([p.make, p.model, p.yearFrom, p.auction, p.starts.length, p.excludeFlood], ["BMW", "X5", 2019, "IAAI", 0, false]);
  const wish = wishFilters({ cars: "BMW X5", yearFrom: 2018, yearTo: 2021, maxMileageKm: 0, fuel: "diesel", drive: "awd", transmission: "auto" });
  assert.deepEqual([wish.fuels, wish.drives, wish.gears, wish.excludeFlood], [["diesel"], ["awd"], ["auto"], true]);
});
