# LotScope — product plan (code)

This is the full list of product changes planned for LotScope, in the order they should be built. It covers what came out of the sales deck work and the idea review (score 19/35): the goal is to make LotScope hard to copy by building on each company's own data and processes, not on the AI check alone.

Two parts already have their own detailed specs. Keep them next to this file in `docs/`:

- `LotScope_payments.md`: plans, subscriptions, single reports, invoices.
- `LotScope_resale_history.md`: VIN auction sale history and resale tracking.

## For Claude Code: how to work with this file

1. Read `CLAUDE.md` in the repository root first. Its project rules are mandatory:
   - no code comments;
   - user-facing text in Ukrainian, wrapped in `t()`, with Polish translations;
   - relative imports with `.ts` inside `src/lib/**`;
   - daisyUI 5;
   - no native `select`, `datalist` or browser dialogs;
   - user-facing errors never mention the database, providers, keys or other internals.
2. Work on one feature at a time, in the order of the table below, unless the owner picks another.
3. Before each feature:
   - ask the owner its open questions and wait for the answers (talk to him in Ukrainian);
   - show mockups of every screen it touches and build only what he approved.
4. After each feature, run `npm run lint`, the type check and `npm test`, and summarise what changed. Do not push: the owner reviews the changes himself.
5. Never put real keys in `.env.example`. Do not scrape auction sites, Encar, bid.cars, AUTO.RIA, OLX or Allegro.
6. **Wording rule:** the expert's corrections are not model training. In the UI and texts call them corrections or company rules that make damage and price estimates more accurate. Never say "навчання", "вчиться" or "уроки" in what clients see.

UI labels below are given in Ukrainian, as they appear in the app, with an English gloss.

## Overview

| # | Feature | Why | Depends on | Hours |
|---|---|---|---|---|
| 1 | Wording: corrections instead of "training" | Matches the sales message | — | 3–5 |
| 2 | «Зроблено в LotScope» badge on reports | Every report advertises the product | — | 4–6 |
| 3 | Expert approval workflow | "Approved by an expert" is a selling point | — | 20–30 |
| 4 | Accuracy page and accuracy guarantee | Proof that estimates are right | 3; guarantee needs 5 | 15–25 |
| 5 | Payments | Take money | `LotScope_payments.md` | 130–185 |
| 6 | Resale history and resale tracking | Company's own cost data | `LotScope_resale_history.md` | 95–130 |
| 7 | Company repair price base | Estimates from the company's own history: competitors can't copy it | 4, 6 | 30–45 |
| 8 | Telegram entry: free reports for new people | A cheap way in for new users | 5 for limits | 30–40 |
| 9 | Client portal and car tracking | Ends "where is my car?" calls; branded portal sells LotScope | — | 50–70 |
| 10 | Repair shop network and recommendation | A second source of revenue, better repair prices | 4 | 35–50 |
| 11 | Referral and partner programme | Sales through freight forwarders and brokers | 5 | 25–35 |
| 12 | Pay per bought car | Price tied to the result | 5 | 10–15 |
| 13 | Cars from Korea | A new source market | data provider | 30–50 + research |
| 14 | Lithuania, Czechia, Slovakia | New destination markets | — | 120–160 |
| | **Total, new work (1–4, 7–14)** | | | **~370–525** |
| | **With payments and resale** | | | **~600–840** |

Two developers at 80 hours a month each give 160 hours a month, so the whole plan is roughly 4–5 months of work.

---

## 1. Wording: corrections instead of "training"

**Why.** The sales message is that expert corrections make estimates more accurate. It is not model training, and the app must say the same.

**Today.** `/expert` shows «Навчання моделі», «Уроки експерта СТО» and «Кожна перевірка звіту може стати правилом. Активні уроки додаються до інструкції моделі…». The expert role hint in `src/lib/shared/roles.ts` says «навчає AI-агента уроками».

**Build.**
- Rename in the UI: «Уроки експерта СТО» → «Поправки експерта» (expert corrections); «Новий урок» → «Нова поправка»; «Навчання моделі» → «Як поправки впливають на оцінки» (how corrections affect estimates).
- New explanation text: «Поправки експерта зберігаються як правила компанії й враховуються в кожному новому аналізі, тому оцінка пошкоджень і ціни ремонту стає точнішою.»
- Update the role hint and the Polish dictionary.
- Keep table and API names (`lessons`) as they are: this is a text change only.

**Hours:** 3–5.

## 2. «Зроблено в LotScope» badge on reports

**Why.** Reports go to clients under the company's brand, so nobody sees LotScope. A small badge turns every report into an advert.

**Build.**
- A line «Зроблено в LotScope · lotscope.…» in the footer of `PrintReport`, the PDF and the public page `/r/[token]`.
- Company setting `showPoweredBy` (default on). Until payments exist, the superadmin turns it off per company. After payments, it is always on for «Приват» and «Незалежний», and off by default for «Команда» and above.
- The link carries `?ref=<company id>` so sign-ups can be traced later (feature 11).

**Hours:** 4–6.

## 3. Expert approval workflow

**Why.** The deck promises that a repair expert approves the estimate before the client sees it. Today an expert can review any report (`report.expert`, `ExpertReviewCard`), but nobody asks them to, and the client cannot see that it was approved.

**Build.**
- **Review request:**
  - a «Надіслати експерту» (send to the expert) button on the report;
  - it sets `report.review = {status: "requested", by, at}` and notifies the company's experts by Telegram, push and email.
- **Expert's queue:**
  - `/expert` gets a «Чекають погодження» (waiting for approval) tab, oldest first, with the waiting time;
  - the expert saves a review with an outcome: «Погоджено» (approved) or «Погоджено з поправками» (approved with corrections).
- **Badge for the client:** the report, the PDF and `/r/[token]` show «Оцінку погодив експерт СТО» with the expert's name and the date.
- **Company setting `requireApproval`:**
  - when on, a report cannot be shared or sent as PDF until it is approved;
  - admin and lead can override it, and the override is written to the activity log.
- **Signals:** «Без погодження понад 24 год» (no approval for more than 24 hours) on `/activity` and in the morning digest.
- **Activity log:** `review_request`, `review_approve`.

**Hours:** 20–30.

## 4. Accuracy page and accuracy guarantee

**Why.** Competitors claim accuracy without public proof. A measured figure on real repair invoices is a strong sales argument.

**Today.** `report.actualRepair` and `accuracySummary` exist, and `AccuracyPanel` sits on `/activity`.

**Build.**
- **«Точність оцінок» (estimate accuracy)**, a page for admin and lead:
  - median error in percent;
  - share of reports within ±25% and ±40%;
  - AI against the expert;
  - errors by damage type and by make;
  - a list of reports with the actual cost entered;
  - CSV export.
- **Reminder to enter the actual repair cost:** 30 days after a client's status becomes «Куплено» (bought), the morning digest asks the manager for the actual repair cost.
- **Benchmark for marketing:** a superadmin export with aggregated, anonymised figures across companies, used only for companies that agreed to it (`companies.settings.shareAccuracy`, off by default).
- **Guarantee (after payments):**
  - if the actual repair differs from the estimate's midpoint by more than 30% and a repair invoice is attached, the company gets the analysis back as a credit (`analysis_credits.reason = 'refund'`);
  - limit: 5 refunds a month per company.

**Hours:** 15–25.

## 5. Payments

See `LotScope_payments.md`.

## 6. Resale history and resale tracking

See `LotScope_resale_history.md`.

## 7. Company repair price base

**Why.** Competitors estimate repair from market averages. LotScope can show the company's own real costs for similar cars. The longer a company works in LotScope, the more accurate its estimates, and the harder it is to leave.

**Data used:**
- actual repair cost on reports (`actualRepair`);
- repair costs from resale tracking (`stock_costs` of the Repair group);
- expert repair ranges (`report.expert`).

**Build.**
- **Similar cases** (`src/lib/shared/similar.ts`, tested), selected by:
  - same make;
  - model, or the same body class;
  - year ±3;
  - same impact zone;
  - overlapping damaged parts;
  - and, among those, the newest first.
- **Report block «Ваші схожі випадки» (your similar cases):**
  - up to 5 cases with the car, damage, estimated and actual repair;
  - the company's median actual repair for such cases;
  - the difference from the current estimate.
- **Into the estimate:**
  - the company's similar cases go into the analysis request as reference data (like the company rules from feature 1, marked as data, not instructions);
  - a button «Врахувати мої дані» (use my data) sets the repair range in the edit draft to the company's median ± its spread.
- **Rules:**
  - show the block only with 3+ similar cases;
  - data never crosses companies.

**Hours:** 30–45.

## 8. Telegram entry: free reports for new people

**Why.** Car finders and importers live in Telegram. A bot that answers a lot link with a short report is the cheapest way to try LotScope.

**Today.** `src/lib/server/telegramBot.ts` serves only linked users: `/me` link code, forwarded messages to client cards, `/today`, `/stop`.

**Build.**
- **Guest mode** for unknown Telegram users:
  - a person sends a lot link or VIN;
  - the bot loads the lot through the existing provider code and runs the analysis;
  - it answers with a short report: verdict, condition score, repair range, turnkey price, main risk.
- **Limits:**
  - 3 free reports per Telegram user, for all time;
  - a global daily cap set by the superadmin;
  - these analyses run in a separate `guest` company, so they never mix with company data.
- **After the free reports:** the bot offers «Отримати повний звіт за $5,99» (get the full report) or a demo for a company, and collects a phone number or company name as a lead.
- **Leads:** a `leads` table (source `telegram`, `ref`, contact, `created_at`) and a superadmin list.
- **Rules:** demo mode never answers guests. Errors never mention providers.

**Hours:** 30–40.

## 9. Client portal and car tracking

**Why.** Importers spend hours answering "where is my car?". A portal under the company's brand removes those calls and shows the client LotScope's value every day.

**Today.** Clients, statuses `new → searching → options → bidding → bought → delivered`, public report links `/r/[token]` with a view count, Telegram bot for staff.

**Build.**
- **Portal `/c/[token]`**, one link per client, created from the client page («Кабінет клієнта», client portal). It shows:
  - the company's brand;
  - lots offered to this client, with their reports in client mode;
  - the deal status;
  - the car's progress.
- **Bid approval:**
  - on an offered lot the client presses «Погоджую ставку до $X» (I approve a bid up to $X) or «Не підходить» (not for me);
  - it writes a client event and notifies the manager.
- **Car progress** after «Куплено» (bought): `paid → in_transit → port → customs → repair → ready → delivered`, with dates and an optional note or photo for each step.
  - The manager updates it from the client page.
  - If resale tracking (feature 6) is built, the same statuses are reused.
- **Notifications to the client:** on each step change, by email or Telegram (the client links Telegram by a code from the portal, as staff do with `/me`).
- **Badge:** «Працює на LotScope» in the portal footer (feature 2 rules).
- **Security:**
  - token as for shared reports;
  - no internal costs or maximum bid;
  - the link can be revoked.

**Hours:** 50–70.

## 10. Repair shop network and recommendation

**Why.** The deck promises a repair shop recommendation in the report. Later the shops can pay for clients, which is a second source of revenue.

**Build, stage 1 (company's own shops):**
- A `repair_shops` table:
  - company;
  - name, city, phone, contact person;
  - specialisations: body, paint, electrics, EV, frame;
  - price level;
  - the company's rating.
- Settings section «СТО-партнери» (partner repair shops).
- **Report block «Рекомендований СТО» (recommended repair shop):**
  - shops whose specialisation matches the damage (impact zone, EV, structural risk) in the client's or company's city;
  - with the shop's own labour rate, if entered, the repair estimate is recalculated with it.
- **«Надіслати в СТО» (send to the shop):** a link to the report in expert view, for the shop's quote. The shop's answer (price, timing) is saved to the report.

**Stage 2 (later, separate decision):** a shared directory of shops across companies and paid placement. Not now.

**Hours:** 35–50 for stage 1.

## 11. Referral and partner programme

**Why.** Freight forwarders, customs brokers and auction agents already serve every importer. Paying them a share of sales is cheaper than ads.

**Build** (after payments):
- **Referral codes:**
  - each company gets a code and a link;
  - a new company that pays with it gets 50% off its first month;
  - the referrer gets one month's credit.
- **Partners:**
  - a `partners` table (name, contact, commission %, default 20%);
  - partner links `?partner=<code>`;
  - the superadmin page shows referred companies, their payments and the commission owed, with CSV for paying out.
- **Attribution:** `ref` or `partner` is stored at sign-up or when the superadmin creates the company, and kept for 12 months.

**Hours:** 25–35.

## 12. Pay per bought car

**Why.** Some companies will prefer to pay only when a deal happens.

**Build** (after payments):
- A plan type «Оплата за авто» (pay per car):
  - unlimited analyses within a fair-use cap;
  - a fee (for example $15) for each car marked «Куплено» (bought) in the CRM or in resale tracking;
  - billed monthly by invoice or card.
- **Fair-use cap:** set per company by the superadmin.

**Hours:** 10–15.

## 13. Cars from Korea

**Why.** Importers in Ukraine also buy cars from South Korea.

**Research first** (no code):
- a legitimate data source for Korean auction lots and photos;
- customs rules for Korean-made cars in Ukraine and Poland;
- shipping rates from Korea.

Write the findings in `docs/korea.md` and agree them with the owner.

**Build:**
- region `kr` in `src/lib/shared/auctions.ts`;
- the provider mapping;
- `kr*` rates in settings (inland, ocean, port);
- regional lines in `REGION_LINES`;
- tests for the calculation.

**Hours:** 30–50 after the data source is chosen.

## 14. Lithuania, Czechia, Slovakia

**Why.** These are the partner deck's neighbour markets for the second half of 2027.

**Build:**
- **Market setting:** `Settings.market` grows from `"ua" | "pl"` to include `"lt" | "cz" | "sk"`.
- **For each country:**
  - a calculation module like `calcPl.ts`: duty, excise or registration tax, VAT, local fees;
  - an i18n dictionary like `i18n/pl.ts`;
  - the AI prompt language;
  - currency and rates (EUR via NBP, or the central bank of each country).
- **Tests:** per country, as in the Polish calculation tests.
- **Rule:** customs and tax figures come from official sources, cited in a comment-free `docs/markets.md`.

**Hours:** 120–160 for the three countries.

---

## Open questions for the owner

1. Order: start with 1–4 (quick, no dependencies) and payments, or another order?
2. Expert approval: should `requireApproval` be on by default for new companies?
3. Accuracy guarantee: is the 30% threshold and 5 refunds a month acceptable?
4. Telegram guest mode: 3 free reports per person, and what daily cap in total?
5. Client portal: email only, or Telegram for clients too?
6. Repair shops: does the company enter its own shops only, or do we build a shared directory later?
7. Referral and partners: 50% off the first month and 20% commission for partners?
8. Pay per bought car: price per car?
9. Korea: which data source and customs rules to research first?
