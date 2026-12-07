import assert from "node:assert/strict";
import { test } from "node:test";
import { displayMake, makesFrom, mergeNames, modelsFrom, yearsBetween } from "../src/lib/shared/vpic.ts";

test("марки з довідника NHTSA: наш запис для відомих, без причепів і мотоциклів", () => {
  const raw = { Count: 6, Results: [
    { MakeId: 1, MakeName: "ALFA ROMEO", VehicleTypeName: "Passenger Car" },
    { MakeId: 2, MakeName: "BMW", VehicleTypeName: "Passenger Car" },
    { MakeId: 3, MakeName: "MERCEDES-BENZ", VehicleTypeName: "Passenger Car" },
    { MakeId: 4, MakeName: "POLESTAR", VehicleTypeName: "Passenger Car" },
    { MakeId: 5, MakeName: "BIG TEX TRAILERS", VehicleTypeName: "Trailer" },
    { MakeId: 6, MakeName: "AC PROPULSION", VehicleTypeName: "Passenger Car" },
  ] };
  assert.deepEqual(makesFrom(raw), ["Alfa Romeo", "BMW", "Mercedes-Benz", "Polestar", "AC Propulsion"]);
  assert.equal(displayMake("ROLLS-ROYCE"), "Rolls-Royce");
  assert.deepEqual(makesFrom({}), []);
});

test("моделі: без дублів і в природному порядку", () => {
  const raw = { Results: [{ Make_Name: "BMW", Model_Name: "X5" }, { Model_Name: "330i" }, { Model_Name: "X5" }, { Model_Name: "M340i" }, { Model_Name: "" }] };
  assert.deepEqual(modelsFrom(raw), ["X5", "330i", "X5", "M340i"]);
  assert.deepEqual(mergeNames(["X5", "3 Series"], modelsFrom(raw)), ["3 Series", "330i", "M340i", "X5"]);
  assert.deepEqual(mergeNames(["Giulia"], ["GIULIA", "Stelvio"]), ["Giulia", "Stelvio"]);
});

test("роки для запиту моделей", () => {
  assert.deepEqual(yearsBetween(2019, 2021, 2026), [2021, 2020, 2019]);
  assert.deepEqual(yearsBetween(2021, 2019, 2026), [2021, 2020, 2019]);
  assert.deepEqual(yearsBetween(2020, 0, 2026), [2020]);
  assert.deepEqual(yearsBetween(0, 0, 2026), []);
  assert.equal(yearsBetween(2000, 2025, 2026).length, 8);
});

test("розшифрування VIN через NHTSA", async () => {
  const { mapVpicVin } = await import("../src/lib/shared/vinDecode.ts");
  const raw = { Count: 1, Results: [{ Make: "ALFA ROMEO", Model: "Giulia", Trim: "Ti", ModelYear: "2019", DisplacementL: "2.0", FuelTypePrimary: "Gasoline", ElectrificationLevel: "", PlantCountry: "ITALY", PlantCity: "CASSINO", BodyClass: "Sedan/Saloon", DriveType: "AWD/All-Wheel Drive", ErrorCode: "0" }] };
  const d = mapVpicVin(raw, displayMake);
  assert.equal(d.make, "Alfa Romeo");
  assert.equal(d.model, "Giulia Ti");
  assert.equal(d.year, 2019);
  assert.equal(d.engineCc, 2000);
  assert.equal(d.fuel, "petrol");
  assert.equal(d.plantCountry, "Italy");
  assert.equal(d.plantCity, "Cassino");
  assert.equal(mapVpicVin({ Results: [{ PlantCountry: "UNITED STATES (USA)", ModelYear: "2021", Make: "TESLA", FuelTypePrimary: "Electric", ElectrificationLevel: "BEV (Battery Electric Vehicle)" }] }, displayMake).plantCountry, "United States");
  assert.equal(mapVpicVin({ Results: [{ Make: "TOYOTA", ModelYear: "2020", FuelTypePrimary: "Gasoline", ElectrificationLevel: "Strong HEV (Hybrid Electric Vehicle)" }] }, displayMake).fuel, "hybrid");
  assert.equal(mapVpicVin({ Results: [{ Make: "", ModelYear: "" }] }), null);
});
