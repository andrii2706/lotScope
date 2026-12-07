import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyReading,
  compareOdometer,
  mileagePatch,
  odometerFlags,
  parseOdometer,
  photoCheckRows,
  readingFromModel,
  takePhotoMileage,
  vinFromModel,
} from "../src/lib/shared/odometer.ts";

const VIN = "1M8GDM9AXKP042788";
const lot = (over = {}) => ({
  make: "BMW",
  model: "X5",
  year: 2020,
  mileage: 0,
  mileageUnit: "mi",
  fuel: "diesel",
  engineCc: 3000,
  batteryKwh: 0,
  auction: "IAAI",
  lotNumber: "1",
  vin: "",
  primaryDamage: "",
  secondaryDamage: "",
  airbags: "unknown",
  titleType: "",
  runStatus: "unknown",
  notes: "",
  bidUsd: 0,
  marketPriceUsd: 0,
  ...over,
});

test("розбір показів одометра з різними роздільниками й одиницями", () => {
  assert.deepEqual(parseOdometer("48,213 mi", "km"), { value: 48213, unit: "mi" });
  assert.deepEqual(parseOdometer("77 590 km", "mi"), { value: 77590, unit: "km" });
  assert.deepEqual(parseOdometer("ODO 125.400", "km"), { value: 125400, unit: "km" });
  assert.deepEqual(parseOdometer("48213 miles", "km"), { value: 48213, unit: "mi" });
  assert.deepEqual(parseOdometer("63 400 км", "mi"), { value: 63400, unit: "km" });
  assert.equal(parseOdometer("", "mi"), null);
  assert.equal(parseOdometer("не видно", "mi"), null);
  assert.equal(parseOdometer("0 mi", "mi"), null);
});

test("порівняння пробігу: збіг, розбіжність, порожні поля, різні одиниці", () => {
  assert.equal(compareOdometer({ mileage: 48000, mileageUnit: "mi" }, { value: 48213, unit: "mi" }).status, "match");
  assert.equal(compareOdometer({ mileage: 18000, mileageUnit: "mi" }, { value: 81000, unit: "mi" }).status, "conflict");
  assert.equal(compareOdometer({ mileage: 0, mileageUnit: "mi" }, { value: 48213, unit: "mi" }).status, "photo_only");
  assert.equal(compareOdometer({ mileage: 5, mileageUnit: "mi" }, { value: 48213, unit: "mi" }).status, "photo_only");
  assert.equal(compareOdometer({ mileage: 48000, mileageUnit: "mi" }, null).status, "listing_only");
  assert.equal(compareOdometer({ mileage: 77250, mileageUnit: "km" }, { value: 48000, unit: "mi" }).status, "match");
  assert.equal(compareOdometer({ mileage: 300, mileageUnit: "mi" }, { value: 700, unit: "mi" }).status, "match");
});

test("порожній пробіг заповнюється з фото, заповнений — ні", () => {
  assert.deepEqual(mileagePatch(lot(), "48,213 mi"), { mileage: 48213, mileageUnit: "mi", mileageSource: "photo" });
  assert.equal(mileagePatch(lot({ mileage: 48000 }), "48,213 mi"), null);
  assert.equal(mileagePatch(lot({ mileageExempt: true }), "48,213 mi"), null);
  assert.equal(mileagePatch(lot(), ""), null);
  assert.equal(mileagePatch(lot({ auction: "CopartCanada", mileageUnit: undefined }), "77590")?.mileageUnit, "km");
});

test("ризик у звіті, коли пробіг в оголошенні й на фото різний", () => {
  assert.equal(odometerFlags(lot({ mileage: 18000 }), "81,000 mi").length, 1);
  assert.equal(odometerFlags(lot({ mileage: 80000 }), "81,000 mi").length, 0);
  assert.equal(odometerFlags(lot(), "81,000 mi").length, 0);
  const taken = { ...lot({ mileage: 18000 }), ...takePhotoMileage(lot({ mileage: 18000 }), { value: 81000, unit: "mi", photo: 7 }) };
  assert.equal(taken.mileage, 81000);
  assert.equal(taken.mileageListed, 18000);
  assert.equal(odometerFlags(taken, "").length, 1);
});

test("відповідь моделі: номер фото в межах, VIN лише з 17 знаків", () => {
  assert.deepEqual(readingFromModel({ odometer: "48213 mi", odometerPhoto: 7 }, 12, "km"), { value: 48213, unit: "mi", photo: 7 });
  assert.equal(readingFromModel({ odometer: "48213 mi", odometerPhoto: 30 }, 12, "km").photo, 0);
  assert.equal(readingFromModel({ odometer: "", odometerPhoto: 0 }, 12, "mi"), null);
  assert.deepEqual(vinFromModel({ vin: VIN.toLowerCase(), vinPhoto: 3 }, 12), { value: VIN, photo: 3 });
  assert.equal(vinFromModel({ vin: "1M8GDM9AXKP04278", vinPhoto: 3 }, 12), null);
  assert.equal(vinFromModel({ vin: "1M8GDM9AXKP04278O", vinPhoto: 3 }, 12), null);
});

test("прочитане з фото: заповнити порожнє, показати розбіжність із заповненим", () => {
  const reading = { odometer: { value: 48213, unit: "mi", photo: 7 }, vin: { value: VIN, photo: 3 } };
  const empty = applyReading(lot(), reading);
  assert.equal(empty.patch.mileage, 48213);
  assert.equal(empty.patch.mileageSource, "photo");
  assert.equal(empty.patch.vin, VIN);
  assert.equal(empty.mileageConflict, null);
  const filled = applyReading(lot({ mileage: 18000, vin: "WBA00000000000000" }), reading);
  assert.deepEqual(filled.patch, {});
  assert.equal(filled.mileageConflict?.value, 48213);
  assert.equal(filled.vinConflict?.value, VIN);
  const same = applyReading({ ...lot(), ...empty.patch }, reading);
  assert.deepEqual(same.patch, {});
});

test("рядки звірки у звіті", () => {
  const fromPhoto = photoCheckRows(lot({ mileage: 48213, mileageSource: "photo", mileagePhoto: 7 }), { odometerOnPhoto: "48,213 mi", vinOnPhoto: "" });
  assert.equal(fromPhoto.length, 1);
  assert.equal(fromPhoto[0].status, "filled");
  assert.equal(fromPhoto[0].photoNo, 7);
  const conflict = photoCheckRows(lot({ mileage: 18000, vin: VIN }), { odometerOnPhoto: "81,000 mi", vinOnPhoto: VIN });
  assert.deepEqual(conflict.map((r) => [r.field, r.status]), [["mileage", "conflict"], ["vin", "match"]]);
  assert.equal(photoCheckRows(lot({ mileage: 18000 }), { odometerOnPhoto: "", vinOnPhoto: "" }).length, 0);
});
