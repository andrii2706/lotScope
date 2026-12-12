import assert from "node:assert/strict";
import { test } from "node:test";
import { ageCoefficient, calculate, exciseEur, pensionPct } from "../src/lib/shared/calc.ts";
import { DEFAULT_SETTINGS, EMPTY_LOT } from "../src/lib/shared/defaults.ts";

const NOW = new Date("2026-06-01");
const settings = { ...DEFAULT_SETTINGS, eurUsd: 1.158 };
const line = (result, key) => result.groups.flatMap((g) => g.lines).find((l) => l.key === key).usd;

test("коефіцієнт віку: рік розрахунку − рік випуску − 1, у межах 1–15", () => {
  assert.equal(ageCoefficient(2020, NOW), 5);
  assert.equal(ageCoefficient(2026, NOW), 1);
  assert.equal(ageCoefficient(2025, NOW), 1);
  assert.equal(ageCoefficient(2000, NOW), 15);
});

test("акциз: ставки за типом пального та об'ємом", () => {
  const lot = { ...EMPTY_LOT, year: 2020 };
  assert.equal(exciseEur({ ...lot, fuel: "petrol", engineCc: 2500 }, NOW), 625);
  assert.equal(exciseEur({ ...lot, fuel: "petrol", engineCc: 3500 }, NOW), 100 * 3.5 * 5);
  assert.equal(exciseEur({ ...lot, fuel: "diesel", engineCc: 2000 }, NOW), 75 * 2 * 5);
  assert.equal(exciseEur({ ...lot, fuel: "diesel", engineCc: 4000 }, NOW), 150 * 4 * 5);
  assert.equal(exciseEur({ ...lot, fuel: "hybrid", engineCc: 2500 }, NOW), 625);
  assert.equal(exciseEur({ ...lot, fuel: "electric", batteryKwh: 75 }, NOW), 75);
});

test("опублікований приклад: Toyota RAV4 2020, бензин 2.5 л", () => {
  const lot = { ...EMPTY_LOT, make: "Toyota", model: "RAV4", year: 2020, fuel: "petrol", engineCc: 2500, bidUsd: 10200 };
  const r = calculate(lot, settings, { auctionFeeUsd: 1150, inlandUsUsd: 0, oceanUsd: 1600 }, { min: 0, max: 0 }, NOW);
  assert.equal(r.customsValueUsd, 12950);
  assert.equal(line(r, "duty"), 1295);
  assert.equal(line(r, "excise"), 724);
  assert.equal(line(r, "vat"), 2994);
});

test("опублікований приклад: Tesla Model Y 2021, 75 кВт·год", () => {
  const lot = { ...EMPTY_LOT, make: "Tesla", model: "Model Y", year: 2021, fuel: "electric", batteryKwh: 75, bidUsd: 11500 };
  const r = calculate(lot, settings, { auctionFeeUsd: 1158, inlandUsUsd: 0, oceanUsd: 1600 }, { min: 0, max: 0 }, NOW);
  assert.equal(line(r, "duty"), 0);
  assert.equal(line(r, "excise"), 87);
  assert.equal(line(r, "vat"), 2869);
  assert.equal(line(r, "pension"), 0);
});

test("пенсійний збір: пороги 165 і 290 прожиткових мінімумів", () => {
  const lot = { ...EMPTY_LOT, fuel: "petrol" };
  const s = { ...settings, usdUah: 40, subsistenceMinUah: 3328 };
  assert.equal(pensionPct(lot, 549120 / 40, s), 3);
  assert.equal(pensionPct(lot, 549120 / 40 + 1, s), 4);
  assert.equal(pensionPct(lot, 965120 / 40, s), 4);
  assert.equal(pensionPct(lot, 965120 / 40 + 1, s), 5);
  assert.equal(pensionPct({ ...lot, fuel: "electric" }, 50000, s), 0);
});

test("разом = сума всіх статей, вилка відповідає ремонту", () => {
  const lot = { ...EMPTY_LOT, make: "BMW", model: "330i GT", year: 2019, engineCc: 2000, bidUsd: 6000, marketPriceUsd: 22000 };
  const r = calculate(lot, settings, {}, { min: 600, max: 1500 }, NOW);
  const sum = r.groups.reduce((s, g) => s + g.subtotal, 0);
  assert.ok(Math.abs(sum - r.totalMidUsd) <= 8, `${sum} vs ${r.totalMidUsd}`);
  assert.equal(r.totalMaxUsd - r.totalMinUsd, 900);
  assert.equal(r.savingsUsd, 22000 - r.totalMidUsd);
});

test("максимальна ставка зберігає цільову вигоду при верхній межі ремонту", () => {
  const lot = { ...EMPTY_LOT, make: "BMW", model: "330i GT", year: 2019, engineCc: 2000, bidUsd: 6000, marketPriceUsd: 22000 };
  const repair = { min: 600, max: 1500 };
  const r = calculate(lot, settings, {}, repair, NOW);
  const budget = 22000 * (1 - settings.targetSavingsPct / 100);
  const at = calculate({ ...lot, bidUsd: r.maxBidUsd }, settings, {}, repair, NOW);
  const above = calculate({ ...lot, bidUsd: r.maxBidUsd + 50 }, settings, {}, repair, NOW);
  assert.ok(at.totalMaxUsd <= budget + 1, `${at.totalMaxUsd} > ${budget}`);
  assert.ok(above.totalMaxUsd > budget, `${above.totalMaxUsd} <= ${budget}`);
});

test("без ринкової ціни максимальна ставка не рахується", () => {
  const lot = { ...EMPTY_LOT, make: "BMW", model: "X", year: 2019, bidUsd: 5000 };
  assert.equal(calculate(lot, settings, {}, { min: 0, max: 0 }, NOW).maxBidUsd, null);
});

test("збір аукціону за сіткою Copart і IAAI", async () => {
  const { tableAuctionFee, buyerFee } = await import("../src/lib/shared/auctionFees.ts");
  assert.equal(buyerFee(5200), 775);
  assert.equal(buyerFee(20000), 1500);
  assert.equal(tableAuctionFee(5200, "Copart").total, 775 + 119 + 95 + 15 + 20);
  assert.equal(tableAuctionFee(5200, "IAAI").total, 775 + 110 + 105 + 15 + 20);
  assert.equal(tableAuctionFee(0, "IAAI").total, 0);
  const lot = { ...EMPTY_LOT, auction: "IAAI", bidUsd: 5200 };
  const r = calculate(lot, settings, {}, { min: 0, max: 0 }, NOW);
  assert.equal(line(r, "auctionFee"), 1025);
  const manual = calculate(lot, { ...settings, auctionFeeMode: "manual" }, {}, { min: 0, max: 0 }, NOW);
  assert.equal(line(manual, "auctionFee"), 520 + 350);
});

test("курси НБУ: розбір відповіді і застосування", async () => {
  const { parseNbu } = await import("../src/lib/shared/rates.ts");
  const r = parseNbu([
    { r030: 840, txt: "Долар США", rate: 41.5, cc: "USD", exchangedate: "03.11.2026" },
    { r030: 978, txt: "Євро", rate: 48.13, cc: "EUR", exchangedate: "03.11.2026" },
    { r030: 985, txt: "Злотий", rate: 11.2, cc: "PLN", exchangedate: "03.11.2026" },
  ]);
  assert.equal(r.usdUah, 41.5);
  assert.equal(r.date, "03.11.2026");
  assert.equal(parseNbu([{ cc: "USD", rate: 41 }]), null);
});

test("регіони: логістика Канади, ЄС і ОАЕ та мито 0 % з EUR.1", async () => {
  const base = { ...EMPTY_LOT, year: 2020, fuel: "petrol", engineCc: 2000, bidUsd: 8000 };
  const ca = calculate({ ...base, auction: "CopartCanada" }, settings, {}, { min: 0, max: 0 }, NOW);
  assert.equal(ca.groups[0].title, "Купівля в Канаді");
  assert.equal(line(ca, "ocean"), settings.caOceanUsd);
  assert.equal(line(ca, "inlandUs"), settings.caInlandUsd);
  const fi = calculate({ ...base, auction: "CopartFinland" }, settings, {}, { min: 0, max: 0 }, NOW);
  assert.equal(line(fi, "ocean"), settings.euOceanUsd);
  assert.ok(line(fi, "duty") > 0);
  const fiEur1 = calculate({ ...base, auction: "CopartFinland", eur1: true }, settings, {}, { min: 0, max: 0 }, NOW);
  assert.equal(line(fiEur1, "duty"), 0);
  const usEur1 = calculate({ ...base, auction: "Copart", eur1: true }, settings, {}, { min: 0, max: 0 }, NOW);
  assert.ok(line(usEur1, "duty") > 0);
  const ae = calculate({ ...base, auction: "Emirates" }, settings, {}, { min: 0, max: 0 }, NOW);
  assert.equal(line(ae, "deliveryUa"), settings.aeDeliveryUsd);
  assert.equal(line(ae, "auctionFee"), Math.round(8000 * settings.auctionFeePct / 100 + settings.auctionFeeFixedUsd));
});

test("від'ємна ставка та ремонт рахуються як 0", () => {
  const lot = {
    ...EMPTY_LOT,
    bidUsd: -10000,
    marketPriceUsd: 10000,
  };

  const r = calculate(
    lot,
    settings,
    {},
    { min: -3000, max: -1000 },
    NOW,
  );

  assert.equal(line(r, "bid"), 0);
  assert.equal(r.repairMinUsd, 0);
  assert.equal(r.repairMaxUsd, 0);
  assert.ok(r.totalMinUsd >= 0);
  assert.ok(r.totalMidUsd >= 0);
  assert.ok(r.totalMaxUsd >= 0);
  assert.ok(r.savingsPct <= 100);
});

test("від'ємні ручні перевизначення витрат рахуються як 0", () => {
  const lot = {
    ...EMPTY_LOT,
    bidUsd: 5000,
    marketPriceUsd: 10000,
  };

  const r = calculate(
    lot,
    settings,
    {
      bidUsd: -10000,
      auctionFeeUsd: -500,
      inlandUsUsd: -500,
      oceanUsd: -1500,
      repairMinUsd: -3000,
      repairMaxUsd: -1000,
    },
    { min: 1000, max: 2000 },
    NOW,
  );

  assert.equal(line(r, "bid"), 0);
  assert.equal(line(r, "auctionFee"), 0);
  assert.equal(line(r, "inlandUs"), 0);
  assert.equal(line(r, "ocean"), 0);
  assert.equal(r.repairMinUsd, 0);
  assert.equal(r.repairMaxUsd, 0);
  assert.ok(r.totalMinUsd >= 0);
  assert.ok(r.savingsPct <= 100);
});