import { test } from "node:test";
import assert from "node:assert/strict";
import { hostOf, normalizeRefCode, poweredByLink, refCodeCandidate, refCodeFrom } from "../src/lib/shared/refCode.ts";

test("код компанії з української назви без форми власності", () => {
  assert.equal(refCodeFrom("ТОВ «Автоімпорт»"), "avtoimport");
  assert.equal(refCodeFrom("Авто Шлях Київ"), "avto-shliakh-kyiv");
  assert.equal(refCodeFrom("Ґанок і Щука"), "ganok-i-shchuka");
});

test("код компанії з польської й англійської назви", () => {
  assert.equal(refCodeFrom("Łódź Auto Import Sp. z o.o."), "lodz-auto-import");
  assert.equal(refCodeFrom("Best Cars LLC"), "best-cars");
});

test("назва лише з форми власності не губиться, порожня дає запасний код", () => {
  assert.equal(refCodeFrom("ТОВ"), "tov");
  assert.equal(refCodeFrom(""), "company");
  assert.equal(refCodeFrom("«»"), "company");
  assert.equal(refCodeFrom("А"), "company");
});

test("довга назва обрізається до 32 символів без дефіса в кінці", () => {
  const code = refCodeFrom("Дуже довга назва компанії що імпортує автомобілі зі США");
  assert.ok(code.length <= 32);
  assert.ok(!code.endsWith("-"));
  assert.ok(normalizeRefCode(code));
});

test("варіанти коду при збігу", () => {
  assert.equal(refCodeCandidate("avtoimport", 1), "avtoimport");
  assert.equal(refCodeCandidate("avtoimport", 2), "avtoimport-2");
  const long = "a".repeat(32);
  assert.equal(refCodeCandidate(long, 12).length, 32);
  assert.ok(refCodeCandidate(long, 12).endsWith("-12"));
});

test("перевірка коду, введеного вручну", () => {
  assert.equal(normalizeRefCode(" AvtoImport "), "avtoimport");
  assert.equal(normalizeRefCode("avto-import-2"), "avto-import-2");
  assert.equal(normalizeRefCode("ab"), null);
  assert.equal(normalizeRefCode("-avto"), null);
  assert.equal(normalizeRefCode("avto-"), null);
  assert.equal(normalizeRefCode("авто"), null);
  assert.equal(normalizeRefCode("avto import"), null);
  assert.equal(normalizeRefCode("a".repeat(33)), null);
  assert.equal(normalizeRefCode(42), null);
});

test("посилання бейджа веде на вхід з кодом компанії", () => {
  assert.equal(poweredByLink("https://app.example.com/", "avtoimport"), "https://app.example.com/login?ref=avtoimport");
  assert.equal(poweredByLink("https://app.example.com", ""), "https://app.example.com/login");
  assert.equal(hostOf("https://app.example.com"), "app.example.com");
  assert.equal(hostOf("not a url"), "");
});
