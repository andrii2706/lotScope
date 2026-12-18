import { test } from "node:test";
import assert from "node:assert/strict";
import {
  JOURNEY_STEPS,
  canDecide,
  cleanBid,
  cleanDay,
  currentJourney,
  firstName,
  isDecision,
  isJourneyStep,
  maskEmail,
  nextJourneyStep,
  sortJourney,
  stageProgress,
} from "../src/lib/shared/portal.ts";

test("journey steps go from payment to handover", () => {
  assert.equal(JOURNEY_STEPS[0], "paid");
  assert.equal(JOURNEY_STEPS.at(-1), "delivered");
  assert.equal(JOURNEY_STEPS.length, 8);
  assert.ok(isJourneyStep("customs"));
  assert.ok(!isJourneyStep("teleport"));
  assert.ok(!isJourneyStep(3));
});

test("current and next step follow the furthest recorded step", () => {
  assert.equal(currentJourney([]), -1);
  assert.equal(nextJourneyStep([]), "paid");
  const entries = [{ step: "ocean" }, { step: "paid" }, { step: "to_port" }];
  assert.equal(currentJourney(entries), 2);
  assert.equal(nextJourneyStep(entries), "port");
  assert.deepEqual(sortJourney(entries).map((e) => e.step), ["paid", "to_port", "ocean"]);
  assert.equal(nextJourneyStep([{ step: "delivered" }]), null);
});

test("stage progress counts the deal stages, lost shows none", () => {
  assert.deepEqual(stageProgress("new"), { done: 1, total: 6 });
  assert.deepEqual(stageProgress("bought"), { done: 5, total: 6 });
  assert.deepEqual(stageProgress("delivered"), { done: 6, total: 6 });
  assert.deepEqual(stageProgress("lost"), { done: 0, total: 6 });
});

test("bid accepts whole dollars with spaces and rejects nonsense", () => {
  assert.equal(cleanBid("8 500"), 8500);
  assert.equal(cleanBid(9000.4), 9000);
  assert.equal(cleanBid(0), 0);
  assert.equal(cleanBid(-1), null);
  assert.equal(cleanBid("abc"), null);
  assert.equal(cleanBid(5_000_000), null);
});

test("day must be a real calendar date", () => {
  assert.equal(cleanDay("2026-12-17"), "2026-12-17");
  assert.equal(cleanDay("2026-02-30"), null);
  assert.equal(cleanDay("17.12.2026"), null);
  assert.equal(cleanDay(null), null);
});

test("email is masked, name shortened", () => {
  assert.equal(maskEmail("oleksandr@gmail.com"), "o***@gmail.com");
  assert.equal(maskEmail("not an email"), "");
  assert.equal(firstName("  Олександр Петренко "), "Олександр");
});

test("client decides once, approval needs a bid", () => {
  assert.ok(isDecision("approved"));
  assert.ok(!isDecision("maybe"));
  assert.ok(canDecide({ bidUsd: 8500, decision: null }, "approved"));
  assert.ok(!canDecide({ bidUsd: 0, decision: null }, "approved"));
  assert.ok(canDecide({ bidUsd: 0, decision: null }, "declined"));
  assert.ok(!canDecide({ bidUsd: 8500, decision: "declined" }, "approved"));
});
