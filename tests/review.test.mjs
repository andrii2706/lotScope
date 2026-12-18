import { test } from "node:test";
import assert from "node:assert/strict";
import {
  approvalLocked,
  approvalOf,
  approvedReview,
  canOverrideApproval,
  isStaleReview,
  normalizeEmail,
  normalizeExternalReview,
  requestedReview,
  reviewQueue,
  waitingHours,
} from "../src/lib/shared/review.ts";

const now = Date.parse("2026-12-16T12:00:00Z");
const requested = (hoursAgo, extra = {}) => ({ ...requestedReview({ by: "Ольга", byId: "u1", now: new Date(now - hoursAgo * 3_600_000) }), ...extra });

test("час очікування і прострочене погодження після 24 год", () => {
  assert.equal(waitingHours(requested(5), now), 5);
  assert.equal(isStaleReview(requested(23), now), false);
  assert.equal(isStaleReview(requested(24), now), true);
  assert.equal(waitingHours(null, now), 0);
  const done = approvedReview(requested(30), { by: "Петро", outcome: "approved", now: new Date(now) });
  assert.equal(isStaleReview(done, now), false);
});

test("погодження зберігає, хто й коли просив, і хто погодив", () => {
  const done = approvedReview(requested(3), { by: "Петро", outcome: "corrected", now: new Date(now) });
  assert.equal(done.status, "approved");
  assert.equal(done.requestedBy, "Ольга");
  assert.equal(done.approvedBy, "Петро");
  assert.deepEqual(approvalOf(done), { by: "Петро", at: new Date(now).toISOString(), outcome: "corrected" });
  assert.equal(approvalOf(requested(1)), null);
  const direct = approvedReview(null, { by: "Петро", byId: "e1", outcome: "approved", now: new Date(now) });
  assert.equal(direct.requestedBy, "Петро");
});

test("черга експерта: лише запити до експертів компанії, найстаріші першими", () => {
  const list = [
    { id: "a", review: requested(2) },
    { id: "b", review: requested(30) },
    { id: "c", review: null },
    { id: "d", review: approvedReview(requested(5), { by: "П", outcome: "approved" }) },
    { id: "e", review: requested(50, { external: { email: "x@y.ua", name: "" } }) },
  ];
  assert.deepEqual(reviewQueue(list).map((r) => r.id), ["b", "a"]);
});

test("без погодження PDF і посилання закриті лише для збережених звітів компанії з обов'язковим погодженням", () => {
  const report = { id: "r1", saved: true, review: requested(1) };
  assert.equal(approvalLocked(true, report), true);
  assert.equal(approvalLocked(false, report), false);
  assert.equal(approvalLocked(true, { ...report, review: approvedReview(report.review, { by: "П", outcome: "approved" }) }), false);
  assert.equal(approvalLocked(true, { id: "tmp-1", saved: false, review: null }), false);
  assert.ok(canOverrideApproval("lead"));
  assert.ok(canOverrideApproval("admin"));
  assert.equal(canOverrideApproval("manager"), false);
  assert.equal(canOverrideApproval("expert"), false);
});

test("пошта стороннього експерта", () => {
  assert.equal(normalizeEmail(" Master@STO.ua "), "master@sto.ua");
  assert.equal(normalizeEmail("master"), null);
  assert.equal(normalizeEmail(5), null);
});

test("висновок стороннього експерта очищується й перевіряється", () => {
  const tags = ["Кузов", "Інше"];
  assert.deepEqual(normalizeExternalReview({ outcome: "approved" }, 1, tags), { error: "Вкажіть своє ім'я." });
  assert.deepEqual(normalizeExternalReview({ name: "Петро" }, 1, tags), { error: "Оберіть, чи погоджуєте ви оцінку." });
  assert.deepEqual(normalizeExternalReview({ name: "Петро", outcome: "approved", repairMinUsd: 900, repairMaxUsd: 500 }, 1, tags), {
    error: "Мінімальна вартість ремонту не може перевищувати максимальну.",
  });
  const ok = normalizeExternalReview(
    { name: " Петро ", outcome: "corrected", verdict: "maybe", repairMinUsd: 1200.4, repairMaxUsd: 2e9, parts: [{ agree: false, costMinUsd: 300, costMaxUsd: 100, note: "x" }], lesson: "Правило", lessonTag: "Кузов" },
    2,
    tags,
    new Date(now),
  );
  assert.equal(ok.outcome, "corrected");
  assert.equal(ok.review.expert, "Петро");
  assert.equal(ok.review.verdict, "");
  assert.equal(ok.review.repairMinUsd, 1200);
  assert.equal(ok.review.repairMaxUsd, 500000);
  assert.deepEqual(ok.review.parts[0], { agree: false, costMinUsd: 100, costMaxUsd: 300, note: "x" });
  assert.deepEqual(ok.review.parts[1], { agree: null, costMinUsd: 0, costMaxUsd: 0, note: "" });
  assert.equal(ok.review.lessonTag, "Кузов");
  assert.equal(ok.review.useLesson, true);
});

test("погодження скидається лише коли змінилась вилка ремонту", async () => {
  const { repairChanged } = await import("../src/lib/shared/review.ts");
  const ai = { repairMinUsd: 2000, repairMaxUsd: 2600 };
  assert.equal(repairChanged({}, { bidUsd: 9000 }, ai), false);
  assert.equal(repairChanged({}, { repairMinUsd: 2000, repairMaxUsd: 2600 }, ai), false);
  assert.equal(repairChanged({}, { repairMinUsd: 1200, repairMaxUsd: 1500 }, ai), true);
  assert.equal(repairChanged({ repairMinUsd: 1200, repairMaxUsd: 1500 }, {}, ai), true);
});
