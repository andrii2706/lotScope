import { test } from "node:test";
import assert from "node:assert/strict";
import { GUEST_REF_RE, guestLang, guestShortText, leadContact } from "../src/lib/shared/guest.ts";

test("short report escapes text and shows the free count", () => {
  const text = guestShortText({ title: "2019 Toyota <Camry>", lotLabel: "лот 71234567", verdict: "обережно", score: 6, zone: "удар спереду", repair: "2 400 – 3 600 $", turnkey: "14 200 – 15 400 $", risk: "підрамник & днище", left: 2, free: 3 });
  assert.match(text, /Toyota &lt;Camry&gt;/);
  assert.match(text, /підрамник &amp; днище/);
  assert.match(text, /2 з 3/);
});

test("language and lead helpers", () => {
  assert.equal(guestLang("pl-PL"), "pl");
  assert.equal(guestLang("uk"), "uk");
  assert.equal(guestLang(undefined), "uk");
  assert.equal(leadContact("  ТОВ <Карго>\n Схід "), "ТОВ Карго Схід");
  assert.equal(GUEST_REF_RE.exec("g_logist-ua")?.[1], "logist-ua");
  assert.equal(GUEST_REF_RE.exec("p_abc"), null);
});
