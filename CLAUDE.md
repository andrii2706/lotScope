@AGENTS.md

# LotScope — project context

This file gives full context for working on the project. Keep it in the repository root next
to `package.json`. The first line imports `AGENTS.md`, which holds the rules for this version
of Next.js.

The project owner writes in Ukrainian: reply to him in Ukrainian. User-facing text is written in
Ukrainian in the code and wrapped in `t()`; Polish companies see it through the Polish dictionary
(see "Markets and languages"). The code has no comments: the owner asked to keep it that way, so do not add any.

## What the product is

LotScope (working title) is a web app for companies that import cars from US auctions
(IAAI, Copart) to Ukraine. The business model is B2B: a tool for the company's sourcing
managers, not a public service for end buyers.

A manager uploads the lot photos and the details from the auction listing and gets:

- an AI damage assessment from the photos: damaged parts, repair scenarios, risks, missing views;
- a repair cost range at the company's own prices;
- a turnkey price: auction, logistics, import duty, excise, VAT, pension fund fee, services;
- the maximum bid at which the client still keeps a target saving against the Ukrainian market;
- a PDF report for the client with the company's logo and contacts.

Competitors that already do something similar for end buyers: Car Spy (carspy.io),
carpybara.AI, Inspect Auction, AutoEstimatePro. LotScope's difference is the company
workspace, the company's own rates, and a report under the company's brand.

## Current state

A working MVP. Verified:

- build, lint and type check pass;
- tests pass (`npm test`): calculations (Ukrainian and Polish), clients and performance stats, Polish dictionary coverage, Polish prompt and mail, VIN checks, lot query parsing, provider mapping, lot search and search facets, odometer and VIN from photos, VIN history, roles, password hashing, reset and invite mail, DB SSL config and history file validation;
- the full flow in a browser on desktop and phone: form → analysis → report → editing
  amounts → print to PDF → history → settings;
- real AI analysis with an API key works: the first real lot (2018 BMW 330i GT xDrive,
  right front corner hit, 12 photos) produced a meaningful result with `"demo": false`.

Not verified: accuracy of repair estimates against a sample of lots with known real repair cost.

## Stack

- Next.js 16.4.6 (App Router, Turbopack; 16.4.5+ closes the November 2026 security advisories, keep `npm audit` at 0), React 19.2, TypeScript 5
- Tailwind CSS 4 (configured through `@theme` in `globals.css`, no `tailwind.config`) with daisyUI 5 (`@plugin "daisyui"` in `globals.css`, themes `light` and `dark` defined there with `@plugin "daisyui/theme"`)
- `@anthropic-ai/sdk` — Claude call with images and structured output
- `lucide-react` — icons
- `@fontsource-variable/inter` (text), `@fontsource-variable/manrope` (headings, big numbers), `@fontsource-variable/geist-mono` (lot numbers, VIN)
- Tests: built-in `node:test`, no extra libraries
- Postgres through `pg` (plain SQL, schema in `db/schema.sql`, applied by `npm run db:migrate`): companies, users, sessions, invites, lessons, reports, report_photos, report_files, audit_log, market_cache, password_resets, app_settings, billing_orders, analysis_credits, analysis_usage, telegram_guests, guest_reports, leads, repair_shops, shop_requests (`payments`, `usage`, `lot_unlocks` and `companies.plan/credits` are left from the old removed billing and are not read). Reports and company settings live in the database
- Requires Node.js 20.9+

## Commands

```bash
npm install
docker compose up -d   # local Postgres on 5432
npm run db:migrate
npm run cleanup:stale  # delete files that were moved or removed in this branch (after unpacking a zip over an old copy), and .next
npm run user:password -- you@example.com   # reset a password (scripts/set-password.mjs, same scrypt format as password.ts, deletes the user's sessions)
npm run dev      # http://localhost:3000
npm run build
npm start
npm run lint
npm test         # tests/*.test.mjs
npx tsc --noEmit
```

## Environment variables

They live in `.env.local` in the project root (that file, not `.env.example` — the app does
not read the template). Restart the server after changing it.

| Variable | Required | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | for analysis | Claude API key. Without it the app runs in demo mode. |
| `ANTHROPIC_MODEL` | no | Model, defaults to `claude-sonnet-5-5`. |
| `ANTHROPIC_EFFORT` | no | Model reasoning depth: `low`, `medium`, `high`, `xhigh` or `max`. Unset = model default. Check that the chosen model supports it. |
| `DATABASE_URL` | yes | Postgres connection string. Without it nobody can sign in. On Supabase use the shared pooler in transaction mode (port 6543). |
| `DATABASE_SSL`, `DATABASE_SSL_CA` | no | `DATABASE_SSL=off` or `verify` overrides SSL; `DATABASE_SSL_CA` (PEM, `\n` allowed) turns on full certificate verification with that CA. |
| `APP_URL` | for Google and mail | Public base URL; the Google redirect URI and password reset links are built from it. |
| `ADMIN_EMAILS` | yes for the first superadmin | Comma-separated emails that get the derived `superadmin` role and the console at `/admin`. Create the account with `npm run user:password -- email` or Google sign-in. |
| `SESSION_HOURS` | no | Session length in hours, default 8. |
| `SALES_CONTACT` | no | Shown on the login page for companies that want access. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | for Google sign-in | OAuth client (Web application). Redirect URI: `APP_URL/api/auth/google/callback`. |
| `GOOGLE_AUTH_URL`, `GOOGLE_TOKEN_URL`, `GOOGLE_USERINFO_URL` | no | Default to Google's endpoints; used by tests to point at a mock. |
| `AUCTION_API_KEY` | no | Licensed auction data provider key (apiauctions.io). Enables lot autofill, photos and comparable sales. Without it "Знайти лот" only shows search links. |
| `AUCTION_API_URL` | no | Provider base URL, defaults to `https://apiauctions.io`. Used by tests to point at a mock. |
| `VINAUDIT_API_KEY`, `VINAUDIT_USER`, `VINAUDIT_PASS` | no | VinAudit (NMVTIS) for automatic VIN history: title records, brands, junk/salvage/insurance records. `/api/history` calls `GET /v2/query` then `GET /v2/pullreport`, both with `key`, `user`, `pass`, `format=json` (data.vinaudit.com docs, checked 2026-11-07); failures are logged with `[vinaudit]`. Trial 10 queries, then $100/month + $1 per query. Verified only against a local mock. |
| `VINAUDIT_API_URL` | no | VinAudit base URL, defaults to `https://api.vinaudit.com`. |
| `AUTORIA_API_KEY` | no | developers.ria.com key for the Ukrainian market price (sign up at developers.ria.com/signup, key in developers.ria.com/account/; free package 1000 requests, 30 per hour). |
| `AUTORIA_API_URL`, `NBU_API_URL` | no | Override AUTO.RIA and NBU endpoints (tests). |
| `RESEND_API_KEY`, `MAIL_FROM` | for invite and password reset mail | Resend key and sender from a verified domain. Without them no mail is sent; in development the reset link is logged to the server console. |
| `MAIL_REPLY_TO` | no | Reply-To for system mail (a shared support mailbox, never a personal one). Without it the footer says the mail is automatic and needs no reply. |
| `RESEND_API_URL` | no | Resend base URL, for tests. |
| `VPIC_API_URL` | no | NHTSA vPIC base URL for the make and model dropdowns, defaults to `https://vpic.nhtsa.dot.gov/api` (free, no key). Used by tests to point at a mock. |
| `ANTHROPIC_READ_MODEL` | no | Cheap model that reads the odometer and VIN from the photos right after upload (`/api/analyze/read`), defaults to `claude-haiku-4-5`; on a 404 the server falls back to `ANTHROPIC_MODEL`. |
| `ANTHROPIC_PARTS_MODEL` | no | Model for the parts price search (web search must be enabled for the org). |
| `CRON_SECRET` | for the daily job | Vercel sends it as `Authorization: Bearer …` to `/api/cron/daily` (schedule in `vercel.json`, once a day ≈ 8:30 Kyiv). Without it the job answers 403. |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` | for the Telegram bot | Bot from @BotFather. After deploy run `npm run telegram:webhook` (needs `APP_URL` on https) to register `/api/telegram/webhook` with the secret. Without them the "Підключити Telegram" button says the bot is not configured. `TELEGRAM_API_URL` overrides the API for tests. |
| `WAYFORPAY_MERCHANT`, `WAYFORPAY_SECRET`, `WAYFORPAY_DOMAIN` | for card payments in UAH | WayForPay invoice (`CREATE_INVOICE`) and callback. `WAYFORPAY_API_URL` for tests. |
| `LIQPAY_PUBLIC_KEY`, `LIQPAY_PRIVATE_KEY` | for card payments in UAH | LiqPay checkout form (our page `/api/billing/liqpay/[id]` submits it) and callback. `LIQPAY_CHECKOUT_URL` for tests. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | for card payments in USD/PLN | Stripe Checkout Session and webhook `/api/billing/hook/stripe`. `STRIPE_API_URL` for tests. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | for browser notifications | Generate once with `npm run push:keys`. Without them push is off; Telegram and email still work. |

Never put a real key in `.env.example` and never commit `.env.local`.

`GET /api/analyze` returns `{ configured, model }` — a quick way to check
whether the key was picked up.

## Structure

Modular layout: routes in `app`, UI in `components/<feature>`, every shared type in `types`, static
configuration in `config`, logic in `lib` split by where it runs. Keep it that way:

- a page file holds only the page component; sub-components go to `components/<feature>/`, constants
  and option lists to `config/`, helpers to `lib/`;
- data shapes (API responses, DB rows used by the client, domain objects) live in `src/types/*.ts`
  and are imported with `import type`; only component props and route-local helper types (`Ctx`, DB row
  shapes used inside one route) stay next to their code;
- `lib/server/*` is server-only (db, auth, providers, AI prompt), `lib/client/*` is browser-only
  (stores, hooks, fetch helper), `lib/shared/*` is pure and used by both and by tests;
- inside `src/lib/**` value imports are relative with the `.ts` extension (`node --test` runs these files
  directly); types come from `@/types/...` (type-only imports are erased); everywhere else use `@/...`.

```
src/app/                     routes only (page.tsx, layout.tsx, error.tsx, global-error.tsx, api/**/route.ts)
  page.tsx                   new analysis form
  report/[id]/page.tsx       on-screen report + PrintReport
  history/page.tsx           "Звіти" dashboard
  search/ expert/ settings/ team/ activity/ accuracy/ clients/ clients/[id]/ admin/ admin/company/[id]/
  login/ invite/[token]/ forgot-password/ reset-password/
  api/**/route.ts            handlers exported as `export const GET = route(handleGET)`
src/components/
  layout/                    AppShell (session guard, theme vars, language key), LangSwitch, Sidebar, MobileNav, NavList (with skeleton), UserBlock, AuthLayout, Logo, Copyright
  ui/                        Button, Card, Loader, Field, NumberInput, Notice, PageHeader, Segmented, Select, StepCard, StatTile, Combobox, ConfirmDialog, Lightbox, OutLink; index.ts re-exports them
  auth/                      AuthForm, GoogleButton
  analysis/                  LotFinder, PhotoUploader (read marks), PhotoReadPanel (PhotoNo, MileageMissing, MileageAsk), HistoryUploader, VinHistoryPanel, VinDecodeButton, MarketPrice
  report/                    CostTable, PrintReport, PhotoCheck, ScoreRing, ExpertReviewCard, HistoryMarket, HistoryDocs, PartsPrices, ReportBlocks (Block, Kpi, Fact, ListBlock, EditField), reportStyles
  admin/                     AuditList, AdminLog, CompanyTable, CreateCompany, AccuracyBenchmark, BillingSettings, BillingOrders, CompanyBillingCard, LeadsTable
  billing/                   BillingSummary, PlanPicker, PackList, OrdersTable, CheckoutDialog, BillingParts, BillingBanner, BillingBlock
  shops/                     ShopsSettings, SendToShopDialog, ShopQuoteForm (public /s/[token])
  accuracy/                  ErrorChip, VersusCard, DamageCard, MakeTable, AwaitingCard, ReportsTable
  clients/                   ClientFields, ClientPicker (form), ReportClient (report header), EventComposer, Timeline, StatusPill
  portal/                    PortalCard, OffersCard (OfferBadge), JourneyCard (client page); PortalStage, PortalJourney, PortalOfferCard (public /c/[token])
  stats/                     LineChart (SVG, hover tooltip, --series-1..3), BarList
  search/                    FilterPanel ("Уточнити": FacetSection + CheckList), QuickChips, ActiveChips, LotRows, LotCards, LotParts, StartStatus, RunBadge, ClientChip, summary (section values for headers and chips)
src/config/                  brand (copyright owner and start year), features (FEATURES switches), navigation (NAV, auth pages, photo), analysis (form options, loading stages), settings (sections, region rows, accents), accuracy (period labels), search (default filters, facet section order and labels, quick chips, view/unit pref keys), auth (Google error texts)
src/types/                   report (LotInput, Analysis, Settings, Report…), auction, vin, pricing, auth (Role, Permission, CurrentUser, Me…), accuracy, admin, team (incl. ActivityData, MemberStats), clients, system, ui
src/lib/server/              accuracy (fact rows, awaiting facts, benchmark), clients (scope, CLIENT_SELECT, owners), auth, db, dbssl, dberror, schema, route, http (fail/readJson/text), scope, members, audit, superadmin, google, password, mail, provider, autoria, cache (market_cache helpers), vpic, reports, prompt, normalize, demo, photoRead
src/lib/client/              lang (useLang, rememberLang, bootLang), clients (API calls, fileToUpload), dates, pdf, api, me, store, rates (useRates/useCostSettings), lessons, theme, images, cars (useMakes, useModels), photoRead (usePhotoReading), useVinHistory, navigation (safeNext)
src/lib/shared/              i18n (t, L, tk, withLang, formats) + i18n/pl.ts (Polish dictionary), clients (statuses, wish, contact links), stats (periods, buckets, metrics, signals), calc, calcPl, auctionFees, auctions, auction, search, facets, lots, vin, vinDecode, vinhistory, partsPricing, odometer, vpic, rates, autoriaMatch, roles, labels, auditLabels, errors, defaults, cars, color, lessons, overrides, expertStats, time, copyright, lotText, accuracy
src/proxy.ts                 redirects pages without a session cookie to /login
tests/*.test.mjs             node:test suites importing src/lib/shared and src/lib/server files directly
db/schema.sql                database schema; scripts/migrate.mjs and lib/server/schema.ts apply it
docs/deploy.md               deployment guide (Ukrainian): step-by-step setup of every service, Vercel variables, external URLs, DNS, Supabase and Vercel security
```

## How an analysis runs

Background mode (users with `save`): the form first saves a report shell with `pending: true` (`body.status = "pending"`, `PENDING_ANALYSIS`), attaches history files, then POSTs the payload to `/api/analyze/jobs`. The payload is stored in `analysis_jobs` and `after()` runs `runJob` (`lib/server/jobs.ts`): `runAnalysis` → `reports.body` gets `analysis`, `demo`, `model` and loses `status`, the job is marked done and the payload dropped, `notifyUser` sends Telegram/push. On error the job and report become `failed` with a user-facing message; `POST /api/analyze/jobs/[id]` retries while the payload exists. `useJobWatcher` (AppShell) polls `GET /api/analyze/jobs?ids=` every 4 s for the user's pending reports and shows a toast. Users without `save` still use the synchronous `/api/analyze`.

1. `page.tsx` collects a `LotInput` and up to `MAX_PHOTOS` (20) photos. `lib/client/images.ts` compresses each photo in the
   browser into three copies: `data` (JPEG up to 1344 px, base64, sent for analysis),
   `thumb` (640 px), `cover` (1200 px). Before sending, `fitPhotosForAnalysis` re-encodes all `data` copies in steps (1152 → 768 px) until the whole request fits `MAX_REQUEST_CHARS` (4.3 MB, under the Vercel 4.5 MB body limit). All photos (first as cover, the rest as thumbs, `STORED_PHOTOS` = `MAX_STORED_PHOTOS` = 20) are stored with the report.
2. POST `/api/analyze` with `{ lot, images, pricing }`. `pricing` comes from the company
   settings: labor rate, paint price per panel, parts preference.
3. `route.ts` checks the session, audits `analyze`, sanitizes and validates the data (`sanitizeLot`), and
   limits photo count and size.
4. With no key, it returns `DEMO_ANALYSIS` with `demo: true`.
5. With a key, it calls `client.messages.create` with `system: SYSTEM_PROMPT`, the lot text,
   photos labelled `Photo N:`, and `output_config.format` of type `json_schema`
   (`ANALYSIS_SCHEMA`). The response is guaranteed valid JSON.
6. `normalizeAnalysis` (`lib/server/normalize.ts`) coerces the result to the type, trims long strings, fixes inverted ranges.
7. The client saves the `Report` through `POST /api/reports` when the user has the `save` permission (otherwise it stays in memory as `tmp-…`, `saved: false`) and navigates to `/report/[id]`.

The API key lives only on the server and never reaches the browser.

### Odometer and VIN from the photos

A listing often has no mileage while a photo shows the cluster (mocks: Design "LotScope — новий UI", boards 19–20).

- Right after upload (`usePhotoReading` in `lib/client/photoRead.ts`, 1.2 s after the photo set stops changing, once per set, only when analysis is configured): `POST /api/analyze/read` (`lib/server/photoRead.ts`, permission `analyze`) sends the photos to `ANTHROPIC_READ_MODEL` with a small JSON schema (`odometer`, `odometerPhoto`, `vin`, `vinPhoto`). Code parses the answer (`parseOdometer`, `readingFromModel`, `vinFromModel`: 17 characters, no I/O/Q) and the form applies it with `applyReading` (`lib/shared/odometer.ts`): an empty mileage (≤ 10 or 0) or VIN is filled and marked `lot.mileageSource = "photo"` / `lot.vinSource = "photo"` with the photo number; a filled value that differs (over 10 % and 500 mi) shows a card "Взяти з фото / Лишити" (`PhotoReadPanel`); taking the photo value keeps the old one in `lot.mileageListed`. Thumbnails with a reading get a lime mark. Without mileage the step shows a hint and "Пробіг невідомий (EXEMPT)" (`lot.mileageExempt`), and "Проаналізувати" first asks "Пробіг не внесено" (`MileageAsk`: Внести / Аналізувати так).
- After the analysis (`runAnalysis`): `odometerFlags` adds a red flag when the listing (or `mileageListed`) and the cluster disagree, and `mileagePatch` fills an empty listing mileage from `analysis.odometerOnPhoto` (`AnalyzeResponse.lotPatch`, merged into `reports.body.lot` by `runJob`). The prompt tells the model not to report VIN or mileage differences itself.
- Report: "Звірка оголошення з фото" (`components/report/PhotoCheck.tsx`, screen and print, rows from `photoCheckRows`): mileage and VIN in the listing, on the photo (with the photo number) and the result (внесено з фото, збігається, не збігається); the mileage chip says "з фото". Tested in `tests/odometer.test.mjs`.

### Division of responsibility

The AI is responsible only for what is visible in the photos and for the repair cost range.
All arithmetic (customs clearance, fees, maximum bid) is deterministic code in `calc.ts` and is
covered by tests. Do not move calculations into the prompt. Anything that can be checked in
code (for example, comparing VINs) should be checked in code, not delegated to the model.

### Honesty of demo mode

A demo report is always explicitly labelled: a notice on the form, a notice in the report,
a "демо" tag in history, a line in the printed report. Do not remove these labels and do not
let the sample pass for a real analysis.

## Calculations (`src/lib/shared/calc.ts`)

Ukrainian customs rules as of 2026:

- customs value = bid + auction fee + inland US delivery + ocean freight;
- import duty 10 % of customs value, 0 % for electric cars;
- excise = base rate in € × engine volume in liters × age coefficient:
  petrol 50 € (100 € above 3000 cc), diesel 75 € (150 € above 3500 cc),
  hybrid is treated as petrol, electric is 1 € per kWh of battery;
- age coefficient = calculation year − model year − 1, minimum 1, maximum 15;
- VAT 20 % of (customs value + duty + excise);
- pension fund fee at first registration: 3 / 4 / 5 % of the value excluding VAT, with thresholds
  at 165 and 290 subsistence minimums (3328 UAH from 01.01.2026); electric cars are exempt.
  In the code the fee base is the customs value.

`calculate(lot, settings, overrides, repair, now)` returns a `CostResult`: four groups of line
items ("Купівля в США", "Розмитнення", "Україна", "Після купівлі"), the turnkey range, the
saving against the market, and `maxBidUsd`.

The maximum bid is found by binary search: the highest bid at which the turnkey total with the
upper repair bound does not exceed `market × (1 − targetSavingsPct)`. It is rounded down to 25 $.

`CostOverrides` are amounts a manager corrected in a specific report. They are stored in the
report and take priority over the rates from settings.

The tests check duty, excise and VAT against published examples (Toyota RAV4 2020,
Tesla Model Y 2021). If you change the formulas, update the tests.

Known simplifications:

- the auction fee follows the published Copart / IAAI buyer-fee grid (`lib/shared/auctionFees.ts`, taken from third-party copies of the schedules checked in 2026: buyer fee + online bid fee + gate/service + environmental + title); `auctionFeeMode: "manual"` falls back to percent + fixed. Grids change: re-check them against copart.com and iaai.com member fee pages;
- plug-in hybrids are not supported;
- exchange rates come from the NBU (`lib/shared/rates.ts`, `/api/rates`, 3 h cache) when `settings.autoRates` is on; `useCostSettings()` in `lib/client/rates.ts` applies them on the client (report, history, activity); manual rates in settings are the fallback. The NBU response shape is assumed (`[{cc, rate, exchangedate}]`) and was verified only against a mock;
- starting logistics rates in `defaults.ts` are approximate 2026 market figures for a sedan via Klaipeda, not a quote.

## Markets and languages

A company has a market in its settings: `Settings.market` is `"ua"` (default) or `"pl"`. It decides the interface and PDF language, the currency, the calculation and the AI prompt. The superadmin picks it when creating a company ("Ринок і мова", `PL_DEFAULTS` from `defaults.ts`: orange accent, EU freight), the company admin can switch it on top of `/settings` (the page then calls `refreshMe`). `CurrentUser.market` / `Me.market` come from `companies.settings->>'market'`.

- Language: `lib/shared/i18n.ts`. The Ukrainian text is the key: `t("Звіти")`, with placeholders `t("Фото {v0}", { v0: n })`. `src/lib/shared/i18n/pl.ts` maps keys to Polish (`PL`) and has regex `PL_PATTERNS` for server messages with numbers. Module-level label objects are wrapped in `L({...})`: their string values become getters that translate on every read, so `ROLE_LABEL[r]`, `AUCTIONS[a].label`, `NAV` and the like follow the current language. Arrays of plain strings are not lazy: translate them where they are shown (`t(tip)`, `t(LOADING_STAGES[i])`, `t(tag)`). Never build label lists at module level from `L` objects (`.map` at import time freezes the language); use a function. Numbers and dates go through `fmtInt`, `fmtNum`, `fmtDate`, `localeOf()`.
- The current language is a module global. On the client `me.ts` sets it from the user's market (`rememberLang`, also stored as `lotscope.lang` and as `data-market` on `<html>`), auth pages guess it from storage or the browser and offer `LangSwitch`, the invite page switches to the inviting company's language. `AppShell` remounts the page content (`key={lang}`) when it changes. Server code must not rely on the global: it passes the language explicitly (`withLang(lang, fn)` for synchronous helpers such as `searchLinks`, `resetEmail(..., lang)`, `inviteEmail({ lang })`, `systemPrompt(market)`, `demoAnalysis(market)`). API error messages stay Ukrainian on the server; `responseMessage`/`userMessage` translate them on the client.
- Coverage: `scripts/i18n-keys.mjs` collects every key (`t()` literals, `L()` values, lotText tables, server messages) and `tests/i18n.test.mjs` fails when one has no Polish translation, when placeholders differ or when Cyrillic is left in a translation. Add translations with `node scripts/i18n-build.mjs file.json` (`{ "uk": "pl" }`).
- Money: the calculation stays in USD internally. `CostResult.currency`/`rate` say how to show it: `money(usd, cost)`, `moneyRange(min, max, cost)`, `moneyOf(settings)`; bids and the maximum bid are always shown in $ (`usd`). Inputs in zloty convert with `cost.rate`.
- Polish calculation (`lib/shared/calcPl.ts`, `calculate` dispatches to it): customs value = bid + auction fee + inland + freight to the EU port; cło 10 %, 0 % when the manager ticks "Auto wyprodukowane w USA" (`lot.usOrigin`, EU regulation 2026/1455 from 1 July 2026, needs proof of origin; the form hints from the VIN: 1/4/5 = built in the USA); akcyza on customs value + cło: 3,1 % up to 2000 cm³, 18,6 % above, full hybrids 1,55 % / 9,3 % up to 3500 cm³, electric 0 %; VAT by `plClearance`: Poland 23 % of customs value + cło + akcyza, Germany 19 % or the Netherlands 21 % of customs value + cło. EU auction lots (Copart Finland): no cło and no import VAT, akcyza on bid + fee, truck to Poland is the second logistics column. Polish costs are in zloty in settings (`plPortPln`, `plTransportPln`, `plRegistrationPln`, `plCompanyFeePln`, `plFirstServicePln`, `plLaborPln`, `plPaintPln`), the market price is `lot.marketPricePln` / `overrides.marketPricePln` (Otomoto has no public API, it is typed by hand). Rates: NBP table A (`parseNbp`, `NBP_API_URL` for tests) when `autoRates`, else `usdPln`/`eurPln`. `pricingSettings()` converts the zloty labor and paint for the AI and the parts prices. Sources for the rates were third-party Polish import guides of 2026 (celna24, autostany, usaimportauto, wcshipping, dreambid); re-check them before relying on the numbers.
- AI: `systemPrompt("pl")` asks for Polish text, Polish body-shop prices and Polish terms; `buildLotText(req, "pl")` prices parts at allegro.pl / olx.pl. Parts search uses `SYSTEM_PL`. Demo report: `DEMO_ANALYSIS_PL`.
- Look (mocks: Design artifact "LotScope Polska — моки UI"): same layout, light theme by default with dark on demand; `:root[data-market="pl"]` switches to Barlow (body) and Barlow Condensed uppercase for h1/h2 (`@fontsource/barlow`, `@fontsource/barlow-condensed`), smaller radii, the orange logo with a "PL" badge, and orange accent by default. The copyright shows the Latin company name (`COPYRIGHT_OWNER_LATIN`) in Polish.

## Clients and performance

- Clients (`/clients`, `/clients/[id]`, permission `clients`: superadmin, admin, lead, manager, user). Tables `clients` (contacts, `owner_id`, `status`, `wish` jsonb, `status_at`), `client_events` (kind `call|telegram|viber|whatsapp|email|meeting|note|status`, `body`, `happened_at`, `next_step`, `next_at`, `next_done`), `client_files` (PDF or image, base64, checked by `parseHistoryDoc`, 60 per client), `reports.client_id`. Scope (`lib/server/clients.ts`): admin sees the whole company, a lead sees clients whose owner is in his team, a manager or user only his own; other clients answer 404. Admin and lead can reassign the owner (`ownerOptions`).
- Statuses `new → searching → options → bidding → bought → delivered`, or `lost`. A status change writes a `status` event (that is what the purchase metrics count). Adding an event with a next step closes the older open next steps of that client. Overdue = open next step with `next_at` in the past; `/clients` lists today's and overdue steps on top.
- The wish (`normalizeWish`): cars as free text (first one is split into make and model by `splitCar` for `/search?make=…&client=`), years (swapped if reversed), turnkey budget, max mileage in km, fuel, gearbox, drive, damage, deadline. Search carries `client` into `/?lot=…&client=`; the form shows `ClientPicker` and sends `clientId` with the report; `POST /api/reports` links it only if the client is in the user's scope. A report can be linked or unlinked later on the report page or the client page (`PATCH /api/reports/[id]` with `clientId`).
- Contacts: buttons call, Viber (`viber://chat?number=`), WhatsApp (`wa.me`), Telegram (`t.me/<handle>` or `t.me/+phone`), email (`contactLinks`). Messages are not imported automatically from chats: the manager adds a record, attaches screenshots or forwards messages to the LotScope Telegram bot (below). Viber has no such bot.
- Performance (`/activity`, "Ефективність", permission `activity`: admin = company with team filter, lead = his team, manager and user = only themselves). `GET /api/activity?period=7d|30d|90d|12m&user=&team=` counts from `audit_log` (`analyze`, `report_save`, `report_pdf`, `unlock`, `login`), `clients.created_at` (new clients), `client_events` (contacts, purchases as `status = bought`) for the period and the previous period of the same length (`periodRange`), per member, plus a time series by day/week/month (UTC buckets, `bucketKeys`) for the selected person or everyone in scope, the client funnel by status, overdue steps, open clients and the average days from client creation to purchase. The page shows tiles with change vs previous period, two line charts (sourcing, clients), the funnel, a ranking, a team table for the admin, a sortable people table with signals (`signalsFor`: idle 7 days, analyses without saves, overdue steps, activity halved) and CSV export (`toCsv`, BOM for Excel). History is computed from `audit_log` on every request; if it gets slow, add a monthly aggregate table.

- Interaction marks: `client_events.kind` also has `missed` ("Без відповіді", a call attempt). `lastContactAt` counts only real interactions (`INTERACTION_KINDS`: call, telegram, viber, whatsapp, email, meeting; not notes, attempts or status changes), `lastAttemptAt` the last `missed`. `contactFreshness` gives today / fresh (<3 days) / aging / stale (`STALE_DAYS` = 7+) / never for open clients; `ContactBadge` shows it in the list, on board cards and in the client header (plus "не відповів" when the last attempt is newer than the last contact). `/clients` has a red banner and a "Контакт" filter for stale clients and a quick-mark button on every row and card; the client page has one-click `QuickMarks`. `/activity` counts stale clients per manager (`stale`, signal and column). Shared report links show "клієнт відкрив · N" in the client's report list.
- Deal outcome (mini CRM): `clients.outcome` jsonb (`lib/shared/outcome.ts`, `normalizeOutcome`): `{kind:"bought", car, reportId, priceUsd, at, note}` for `bought`/`delivered`, `{kind:"lost", reason, note, at}` for `lost` (`LOST_REASONS`: price, elsewhere, outbid, no_lots, changed, no_answer, other). Moving a client to bought/delivered/lost on the client page or the board opens `OutcomeDialog` (`askOutcome` / `OutcomeHost` in AppShell; which car from the client's reports or a free-text car, turnkey price with a "from report" suggestion, date, or the loss reason); cancelling keeps the old stage. `PATCH /api/clients/[id]` with `outcome` validates it against the stage, links the bought report to the client, clears the outcome when the client goes back to an open stage, closes open next steps on `lost`, audits `client_deal` / `client_lost`. `OutcomeCard` on the client page: cars offered, sent, viewed, contacts, days, and the result; the report list marks the bought car "куплено" and the rest "не куплено".
- Sales (`/sales`, "Продажі", permission `clients`; admin = company with team and person filters, lead = team, manager = self): `GET /api/sales?period=&team=&user=` per person: analyses (reports authored), cars offered (reports linked to the person's clients), sold (deals closed in the period: `outcome.at`, else the first `bought` status event, else `status_at`), lost clients, not sold cars (offered cars of closed clients minus the bought one, `notSoldOf`), deal sum, open and stale clients, average days to a deal (`salesMembers`, `salesTotals`, `reasonCounts` in `lib/shared/sales.ts`). The page: six tiles, a per-manager table, loss reasons, deals and losses lists, CSV.
- Board view on `/clients` (`ClientBoard`: drag between statuses, arrow buttons for touch and keyboard), view stored per browser (`useLocalPref`). Quick contact (`QuickContactHost`, button on `/clients`, command palette) records an event for any client without opening it.
- Reminders: nav badge from `GET /api/clients/due?until=` (own clients, open next steps until the end of the local day, plus unseen auto-picked lots). The daily cron (`/api/cron/daily`) runs `refreshAllMatches` (`lib/server/matches.ts`: up to 6 active lots per open client with a make in the wish, table `client_matches`, kept 14 days), `morningDigest` (email + Telegram + push per `users.prefs.notify`, skips `@lotscope.demo`) and on Mondays `weeklyReport` to admins and leads. `?only=matches|digest|weekly` runs one step. Manual refresh: `POST /api/clients/[id]/matches`.
- Message templates: company setting `messageTemplates` (`lib/shared/templates.ts`, defaults when empty), variables `{name} {car} {budget} {manager} {company} {report}` (`{report}` = public link of the client's latest shared report).
- Messages to clients: `MessageComposer` modal (`openMessage(client)` in `lib/client/message.ts`, `MessageHost` in AppShell), opened from the clients list, `ClientPreview`, the client page (`MessageCard`) and the steps on "Сьогодні". The manager picks a channel the client can be reached on (`messageChannels`: Telegram, Viber, WhatsApp, SMS, Email, Instagram; the client's preferred channel is preselected), a template or own text, and the app opens the messenger with `messageLink` (`lib/shared/messages.ts`): WhatsApp, SMS and email get the text in the link; Telegram, Viber and Instagram cannot take text for a contact, so the text is copied and a toast says to paste it. The message is saved as an event of that channel (`kindOfChannel`) unless unticked. Nothing is sent by the server.
- Source and channel: `clients.source` holds a source id from `CLIENT_SOURCES` (`lib/shared/sources.ts`: instagram, facebook, tiktok, telegram, site, google, autoria, olx, referral, repeat, call, office) or free text for "Інше"; `normalizeSource` maps old free text to ids, `sourceLabel` shows it. `clients.channel` is the preferred contact channel (`CONTACT_CHANNELS`). The form picks both with chips; the list shows a source badge and filters by source; `/sales` shows "Звідки приходять клієнти" (`sourceRows`: new clients in the period per source, bought, lost, conversion, deal sum).
- Contact kinds: `client_events.kind` also has `instagram` and `sms`; `INTERACTION_KINDS` / `INTERACTION_SQL` include them. `ClientSummary.lastContactKind` (latest interaction) is shown next to the last contact; `ChannelStats` (`channelCounts`) shows how the manager contacted the client on the client page and in `ClientPreview`.
- Telegram bot (`lib/server/telegramBot.ts`): `/me` creates a one-time code (`telegram_links`, 15 min) and opens `t.me/<bot>?start=<code>`; the webhook links `users.telegram_id`. Forwarded messages, photos and PDF/images (≤3 MB) collect for 90 s in `telegram_pending`, the bot asks which client (inline keyboard of up to 8 clients in scope) and saves one `telegram` event with files. `/today` lists today's steps, `/stop` unlinks. Notifications (`notifyUser`): "report ready" and the morning digest.
- Client portal («Кабінет клієнта», mocks: Design "LotScope — Кабінет клієнта (макет)"): one revocable link per client, `/c/[token]` (in `PUBLIC_PATHS` and the proxy allow-list), company brand, no internal costs, max bid or expert notes. Columns `clients.portal_token` (unique, `POST/DELETE/PATCH /api/clients/[id]/portal`, audited `client_portal`; revoking also drops `portal_telegram_id`), `portal_views`/`portal_viewed_at` (counted like shared reports, not for signed-in people of the same company), `portal_reports` (show linked reports). Offers: reports linked to the client, not pending, approved when the company has `requireApproval`; the manager sets a bid for approval per report (`portal_offers`, `PUT /api/clients/[id]/offers`, audited `client_offer`, a new bid clears the decision); `OffersCard` shows the computed max bid only to the manager. The client presses «Погоджую ставку до $X» or «Не підходить» once (`POST /api/public/portal/[token]/decision`, `canDecide`, atomic on `decision is null` and the same bid), which writes a client event of kind `portal` and `notifyUser`s the owner. The turnkey range is computed on the server; «Відкрити звіт» opens `/c/[token]/report/[rid]` (`reportForPortal`, the same `SharedReportView` as `/r/[token]`, photos via `/api/public/portal/[token]/report/[rid]/photo/[n]`) without a separate share link and without counting share views. Car journey after `bought`/`delivered`: `client_journey` (one row per step, unique `(client_id, step)`, date, note, one photo as a data URL ≤ `JOURNEY_PHOTO_MAX`), steps `paid → to_port → ocean → port → customs → repair → ready → delivered` (`lib/shared/portal.ts`, tested in `tests/portal.test.mjs`), `POST/DELETE /api/clients/[id]/journey` (audited `client_journey`), photos via `/api/clients/[id]/journey/[jid]/photo` and `/api/public/portal/[token]/photo/[jid]`. With «Повідомити клієнта» (`notifyClientStep`, only while the portal is on) the client gets an email (`listEmail`, company language) and a Telegram message when linked: «Отримувати в Telegram» in the portal makes a one-time `p_…` code (`portal_telegram_links`, 30 min), the bot's `/start p_…` sets `clients.portal_telegram_id`, `/stop` from an unlinked chat clears it. «Надіслати клієнту» opens `MessageComposer` with the link prefilled (`openMessage(client, text)`).
- Goals: company defaults `goalAnalyses`, `goalContacts`, `goalDeals` in settings, per-person override in `users.prefs.goals` (`PUT /api/team/goals`, admin or the person's lead). `/api/activity` returns month-to-date progress (`goalProgress`, month in Kyiv or Warsaw time); `GoalsPanel` shows bars with today's pace mark.
- Accuracy: `report.actualRepair` (`PATCH /api/reports/[id]` with `actualRepair`, author/expert/lead/admin, audited `report_actual`). `accuracyRow` compares the AI range midpoint and the expert range midpoint with the actual cost (types in `types/accuracy.ts`, logic in `lib/shared/accuracy.ts`, tested in `tests/accuracy.test.mjs`). `AccuracyPanel` on `/activity` (compact with a link for people with `accuracy`).
- «Точність оцінок» (`/accuracy`, permission `accuracy`: admin = company with team filter, lead = his team, a lead without a team only himself; mock: Design "LotScope — Точність оцінок (макет)"): `GET /api/accuracy?period=90d|12m|all&team=` reads live reports with a fact (`accuracyRows` in `lib/server/accuracy.ts`, by report author) and returns `accuracyReport`: AI median absolute error, share within ±25 % and ±40 %, share in the AI range, median error of the previous period of the same length (by `actualRepair.at`), AI against the expert on reports with both, groups by primary damage and by make (`groupErrors`, case-insensitive, `few` under 3 reports), and the rows. When the scope has no live report with a fact, the page uses demo reports and says so (`AccuracyData.demo`, notice «Демо-дані»). CSV export in the browser (`accuracyCsvRows`, amounts in $). Medians, not means, so one bad lot does not move the figure.
- Reminder to enter the actual repair: a client in `bought`/`delivered` with `outcome.kind = "bought"`, an `outcome.reportId` and `outcome.at` older than `ACTUAL_AFTER_DAYS` (30) whose report has no fact (`awaitingActual`, by report author, because only the author, expert, lead or admin can open the report and enter the fact). The morning digest lists them to the author (`Внесіть фактичний ремонт…`, link to `/report/<id>`); `/accuracy` shows them in «Чекають фактичної вартості»; `/api/reports` adds `boughtAt` (from the client's outcome when it points at that report) and `ActualRepairCard` (`#actual`) shows «Авто куплено N дн. тому» (`actualDueDays`); a link with `#actual` switches the report to «Для себе» and scrolls to the card. The guarantee (refund credit when the fact is over 30 % off) waits for payments.
- Benchmark: company setting `shareAccuracy` (card «Дані точності для бенчмарку» on `/settings`, shown to roles with `accuracy`, `false` by default; personal companies are never pooled). The superadmin console tab «Точність» (`AccuracyBenchmark`, `GET /api/admin/accuracy`) shows how many companies agreed and the pooled AI figures; `?format=csv` exports only aggregates by month, market, damage and make, drops groups under `BENCHMARK_MIN` (5) reports or `BENCHMARK_MIN_COMPANIES` (3) companies, so no row describes one company, and is audited as `accuracy_export`. No VIN, car titles, clients, people or company names leave the database.

## Reports: decision, sharing, comparison

- `DecisionCard` (screen and PDF): verdict, turnkey, max bid (or savings in client mode), main risk (`mainRisk`) and the next action (`decide`, `lib/shared/decision.ts`).
- Damaged parts carry `photos` (1-based photo numbers from the model, `normalizeAnalysis` keeps valid ones). `PartsList` shows the numbers; a click opens the photo and outlines the part's thumbnails.
- "Для себе / Для клієнта" (`useReportMode`, per browser): client mode hides max bid, the line-item table, parts prices, expert card and editing; `PrintReport` follows the mode (compact group table). Every cost line explains its source (`lineWhy`: manual change, lot data, auction tariff, customs formula, company tariff, AI/expert/manual repair).
- Share link: `POST/DELETE /api/reports/[id]/share` (permission `pdf`, report in scope, not pending) sets `reports.share_token`. Public page `/r/[token]` (in `PUBLIC_PATHS` and the proxy allow-list) loads `/api/public/report/[token]`: company brand, photos via `/api/public/report/[token]/photo/[n]`, analysis without internal fields, cost computed on the server with company settings and live rates but only group subtotals, turnkey, market and savings. `?view=1` counts a view unless the viewer is signed in to the same company; the report shows views.
- Expert approval (`lib/shared/review.ts`, tested in `tests/review.test.mjs`; `lib/server/review.ts`): `reports.body.review` = `{status: requested|approved, outcome: approved|corrected, requestedAt/By/ById, external: {email,name}|null, approvedAt, approvedBy}`. "Надіслати експерту" (`ReviewRequest`, not for experts) → `POST /api/reports/[id]/review` with `to: "company"` (409 when the company has no active expert; `notifyExperts` sends each expert an email when mail is configured (not to `@lotscope.demo`), plus `notifyUser`, i.e. the Telegram and push channels that expert turned on) or `to: "external"` + email (only `canOverrideApproval` roles: admin, lead, superadmin, since the link returned on screen would let anyone else approve their own report; managers see only "Експерт компанії"; vendor expert outside the company: one link per report in `review_links`, token stored as SHA-256, 14 days, `reviewEmail`, the API returns `{url, emailed}` like invites). `DELETE` cancels (requester, lead, admin). The company expert approves in `ExpertReviewCard` ("Погоджено" / "Погоджено з поправками"): `PATCH /api/reports/[id]` with `expert` + `approve`; the vendor expert uses the public page `/review/[token]` (`ExternalReviewForm`, `GET/POST /api/public/review/[token]`, photos via `/api/public/review/[token]/photo/[n]`, `/review` is in `PUBLIC_PATHS` and the proxy allow-list), which in one transaction (`submitExternalReview`) claims the link, saves `expert`, the repair range into `overrides` only when the expert changed the current range (the form starts from `overrides` or the AI range, `PublicReview.repair`), the approval, and the correction into `lessons` switched off under its own id `x-…` so it never touches the company expert's `r-…` correction (an expert or admin turns it on at `/expert`). The external email may not belong to a non-expert user of the company. A used or expired link returns only the company, title and approval, no lot data or photos; an open link hides the bid and market prices. A non-expert who changes the repair range of an approved report resets `review` (audited as `review_cancel`) and, when the company has `requireApproval`, revokes the client share link, and an unapproved locked report prints a placeholder sheet instead of `PrintReport`. Both notify the requester. `/expert` has the tab "Чекають погодження" (`reviewQueue`: company requests, oldest first; `ReviewQueue`). `ApprovalBadge` «Оцінку погодив експерт СТО · name · date» is in the report header, `PrintReport` (PDF) and `/r/[token]` (`PublicReport.approval`). Company setting `requireApproval` (card "Погодження експертом" on `/settings`; `true` for companies created on `/admin`, `false` in `DEFAULT_SETTINGS` so older companies are unchanged): `approvalLocked` disables PDF, print and share for unapproved saved reports; admin, lead and superadmin (`canOverrideApproval`) may confirm and go ahead, which audits `review_override` (share sends `override: true` to the share route, PDF/print to the event route). The PDF itself is built in the browser, so that gate is client-side; the share link is enforced on the server. Signals: `MemberStats.unapproved` / signal `unapproved` on `/activity`; the morning digest adds the requester's reports waiting over 24 h and sends experts their queue (`expertDigest`). Audit: `review_request`, `review_approve`, `review_cancel`, `review_override`.
- «Ваші схожі випадки» (company repair price base, mock: Design "LotScope — Ваші схожі випадки (макет)"): `lib/shared/similar.ts` (tested in `tests/similar.test.mjs`) picks the company's own reports (never other companies, no demo, not pending) with a fact: the actual repair (`actualRepair`) or, without it, the expert range (`report.expert`); resale costs will join when feature 6 exists. Match: same make, same model (`modelKey`: first word, two for names like Model 3 or Grand Cherokee, three for Range Rover; case-insensitive), year ±`SIMILAR_YEARS` (3), the same impact zone (`zoneOf`: the auction damage code first, then keywords in `analysis.impactZone`), at least one shared damaged part (`partKeys`: Ukrainian, Polish and English word starts; a report whose parts are not recognised gets no block), newest fact first, up to 5. There is no body-class field on lots, so the "same body class" alternative is not implemented. `GET /api/reports/[id]/similar` (report in the user's scope; cases come from the whole company, `open` only for reports the user can open) returns cases and `similarSummary` (median of fact midpoints, spread = quartiles, rounded to 50 $) only from `SIMILAR_MIN` (3) cases. `SimilarCases` shows it on the report in «Для себе» mode between parts prices and the cost block, `SimilarPrint` in `PrintReport` when not in client mode; «Врахувати мої дані» puts the spread into the edit draft. Analysis: `similarForPrompt` (make, model, years, zone from the lot, no parts) adds up to 5 cases as reference data to the user message when there are 3 or more (`similarPromptBlock`, marked as data, not instructions, with part names; user text is stripped of `<`, `>` and line breaks and cut to 60 characters).
- `/compare?ids=a,b,c,d`: 2–4 reports side by side, best value per row highlighted (`compareBest`). Picked from `/history` checkboxes or the client page.
- «Зроблено в LotScope» badge (`components/report/PoweredBy.tsx`): under the disclaimer in `PrintReport` (print and PDF) and at the bottom of `/r/[token]`, links to `<current origin>/login?ref=<company code>` (the app's own domain for now). `companies.powered_by` (default on) and `companies.ref_code` (unique, 3–32 of `a-z0-9-`, `lib/shared/refCode.ts`: `refCodeFrom` transliterates the company name and drops legal forms such as ТОВ or Sp. z o.o.) are columns, not settings, because the settings PUT replaces the whole jsonb. A missing code is generated on first read (`ensureRefCode` in `lib/server/refCode.ts`, called by `currentUser`, the public report and the admin company page; `-2`, `-3`… on a clash). Only the superadmin changes both on `/admin/company/[id]` (`PoweredByCard`, actions `poweredBy` and `refCode`, audited as `company_badge` and `company_ref`). `Me.poweredBy` / `Me.refCode` feed the PDF; `PublicReport.company.poweredBy` / `refCode` feed the public page. The `ref` is not stored at login yet (feature 11).

## App shell

- Layout (mocks: Design artifact "LotScope — новий UI (мокапи)"): `TopBar` on `lg+` (logo cell in the dark chrome color, breadcrumbs from the active `NAV` item plus a detail title that pages set with `useCrumbTitle` from `lib/client/crumb.ts`, the Ctrl K search button, "Створити" menu, notifications, user menu with profile, theme and logout) and a dark `Sidebar` below it with `NAV` grouped by `group` (`NAV_GROUPS`: Робота, Аналітика, Керування), collapsible to icons (`lotscope.navCollapsed` in `useLocalPref`). Phones: dark `MobileNav` header (title, search, notifications, menu) and `BottomNav` (two sections, the lime "+" that opens the same create menu, one more section, "Більше" opens the drawer). Menus use `components/ui/Menu.tsx` (outside click and Escape close, arrow keys move between `menuitem`s). The notifications panel reads `useDue` (`items` with `late`, unseen matches). "Новий клієнт" from the create menu opens `ClientFormDialog` anywhere (`openClientForm()` in `lib/client/clientForm.ts`, host in AppShell; `/clients?new=1` opens it too). The same modal edits a client on the client page (`openClientForm(client)` resolves with the saved client).
- "Сьогодні" (`/today`, permission `clients`, home for lead, manager and user via `homeFor`; login and invite go to `afterLogin()`): `GET /api/today` returns the user's own open next steps until the end of the local day, own clients, up to 6 unseen auto-picked lots and month goals. `lib/shared/today.ts` (`staleClients`, `funnelCounts`, `stepTiming`, `greeting`) is tested in `tests/today.test.mjs`. Steps can be ticked done in place.
- `/clients` list on `xl` is master-detail: a click on a row selects it and `ClientPreview` shows contacts, the stage stepper, the next step, quick marks, cars and the last records; ctrl/cmd-click or smaller screens open the full client page.
- Report page on `xl`: two columns, the right one sticky with the score, turnkey price, KPIs, cost bar and the stacked `DecisionCard` (main risk and what to do).
- Ctrl/Cmd+K command palette (`CommandPalette`): sections, quick contact, reports (local store) and clients (`/api/clients?q=`).
- Phone: `BottomNav` (hidden on the form page, which has its own sticky button), camera button in `PhotoUploader` (`capture="environment"`).
- PWA: `app/manifest.ts`, `public/sw.js` (push and notification click), icons in `public/`. `/me`: Telegram link, push on this device, morning digest, install button.
- Onboarding checklist on `/history` until done or hidden.
- Demo company: superadmin console "Демо-компанія для показу" or `npm run demo:seed [-- --pl]` (`lib/server/demoSeed.ts`): team, 5 users with one shown-once password on `@lotscope.demo`, 12 demo-labelled reports, 8 clients in all statuses, goals and audit history.

## Auctions and regions (`src/lib/shared/auctions.ts`)

- `AuctionName`: `Copart`, `IAAI` (US), `CopartCanada`, `CopartFinland`, `Emirates` (all five come from apiauctions.io: `get-auctions` returns `COPART`, `COPART CANADA`, `COPART FINLAND`, `IAAI`, `EMIRATES AUCTION`), and `Other`. Each has a label, short badge name, provider name, region (`us | ca | eu | ae`) and badge color. `auctionFromProvider` maps provider strings, `auctionLotUrl` builds lot links (copart.ca/lot, copart.fi/en/lot; Emirates falls back to a Google search).
- Search sends `auction_names[]` to `get-active-lots` (that is the documented filter; `get-cars` takes a single `auction_name`). Make and model dropdowns (search page and the new analysis form) come from the NHTSA vPIC dictionary: `GET /api/cars/makes` (makes for car, MPV and truck, trailers/buses/motorcycles dropped) and `GET /api/cars/models?make=&from=&to=` (models for that make per year, up to 8 years, or all years), `lib/server/vpic.ts` with pure parsing in `lib/shared/vpic.ts` (`makesFrom`, `modelsFrom`, `displayMake`, `mergeNames`, `yearsBetween`), merged with the built-in `CARS` list, cached 6 h in memory and 30 days in `market_cache` (`vpic:*`); on any failure the built-in list is used and `[vpic]` is logged. Client: `useMakes` / `useModels` (`lib/client/cars.ts`). `Combobox` with `minChars={0}` opens the full list on focus, puts matches that start with the typed text first, shows the whole list again when the value equals an option (up to 300 rows) and on blur replaces a case-insensitive match with the option spelling. Verified only against a local mock: the sandbox cannot reach vpic.nhtsa.dot.gov. Make and model are case-insensitive: `normalizeFilters`, `wishFilters` and the search page pass them through `canonicalMake` / `canonicalModel` (`lib/shared/cars.ts`, "alfa romeo" / "GIULIA" → "Alfa Romeo" / "Giulia"; an unknown make in one case becomes Title Case, an unknown model stays as typed and the loose search matches it case-insensitively). Only make, model, years and auction go to the provider (the top row; "Ставка до" sits there too but is filtered in code); `/api/search` applies only `providerOnly(filters)` and returns every mapped lot of the page, and the page filters the loaded lots in the browser with `filterLots` (mock: Design "Фільтри як на IAAI", mock 17). Layout: "Швидкий вибір" chips (Buy Now, Run & Drive, Clear title, Ключі є, Нові за 24 год only when lots carry a listing date, Торги сьогодні) with counts; the "Уточнити" card (`FilterPanel`, 290px on `xl`, a full-width block behind a "Фільтри · N" button below `xl`) with collapsible sections in IAAI order (type, year, make, model, series, mileage mi/км, primary damage + "Без Water/Flood" + excluded heavy damages, loss type, start code, keys, airbags, sale document, title state, sale format, auction date, yard state + city text, fuel, drive, gearbox, cylinders, body, colour, ACV); results card with count, sort, "Рядки / Картки" (`lotscope.searchView` in `useLocalPref`, mileage unit in `lotscope.searchUnit`), active-filter chips with × per section, the dense table (cards on phones) and "Показати ще", which appends the next provider page. The make section switches the make with a new search. `mapActiveLot` reads tolerantly: series/trim, vehicle type, loss type, cylinders, body, colour, ACV (`acv`, `actual_cash_value`, `est_retail_value`…), title state (field or "(TX)" in the title), sale format (live/timed), yard state (field or parsed from the location), listing date; missing ones stay empty. `startCodeOf` groups the run status (run_drive, starts, stationary, esp, unknown), `titleGroup` the document (clean, salvage, rebuilt, repairable, parts, billofsale). `lotFacets` (`lib/shared/facets.ts`) counts options over the loaded lots with every other section's filter applied (the section's own filter is ignored, IAAI style); a section is hidden when no loaded lot has that field. Missing data: once you filter on a field, lots without it drop out, except fuel, drive, gearbox, keys and airbags, which keep lots without data (the old behaviour; the section says how many). `normalizeFilters` migrates the old booleans (`runDriveOnly`, `keysOnly`, `excludeDeployed`, `buyNowOnly`, `transmission`). Not offered because the provider has no such fields: distance from ZIP, who can buy. Sorted by `sortLots` (date, bid, year, mileage). Client auto-matches (`wishFilters`) pass the wish's fuel, drive and gearbox. Comparables from `get-cars` are filtered in code to auctions of the same region (`salePricesFrom(raw, allowed)`).
- Provider prices are treated as USD: the docs describe price filters as "integer · USD". Not verified for Canada, Finland and UAE — run `npm run provider:check` and look at one lot per auction.
- Calculation by region (`calc.ts`): `regionalRates` picks inland / ocean (or truck to the Ukrainian border for the EU) / port / delivery from `ca*`, `eu*`, `ae*` settings; US keeps the original keys. Line labels and the first group title follow the region (`REGION_LINES`). The Copart/IAAI fee grid applies only to US auctions and `Other`; other auctions use the percent + fixed from settings.
- Import duty is 0 % for electric cars and for EU-region lots with `lot.eur1` (checkbox "Авто виготовлене в ЄС, продавець дасть EUR.1", shown only for EU lots). Origin is the plant country, not the auction country.
- VIN decoder: `/api/vin-decode` tries the provider `/api/v2/vin-decoding` (`mapVinDecoding`, only with `AUCTION_API_KEY`) and falls back to NHTSA vPIC `DecodeVinValues` (`decodeVinVpic` in `lib/server/vpic.ts`, `mapVpicVin` in `lib/shared/vinDecode.ts`, cached 30 days as `vpic:vin:<VIN>`), which also fills a missing engine volume, fuel or plant from the provider answer. The button "Розшифрувати VIN" is always shown; it fills empty make/model, year, engine, fuel and stores `lot.plantCountry` (`isEuPlant`). A VIN neither source knows answers 404 "Не вдалося розшифрувати цей VIN…". Client 4xx answers are logged with `console.warn` (only 5xx and network errors with `console.error`), so the Next dev overlay does not pop up for expected answers. Both sources verified only against mocks.
- Regional starting rates are rough (Canada from Meest's 3 499 CAD Toronto/Montreal → Chornomorsk, 2025; UAE from a 2026 dealer article, 1 800–2 500 $; no fresh EU figure). IAA Canada, Manheim, OPENLANE, ACV and other European platforms have no legitimate data source yet (research of 2026-11-03).

## Payments

Owner's scheme (2026-12-17): a company subscription (plan × number of managers, monthly or yearly with a discount) plus prepaid packs of analyses; card through WayForPay, LiqPay or Stripe, or a bank-transfer invoice. Prices are not in code: the superadmin sets them in `/admin` → «Ціни» (`app_settings` key `billing`, `BillingConfig`: plans with `usd`/`pln` per manager per month and analyses per manager, packs, yearly discount, provider switches, seller details for invoices, Telegram guest settings). Pure logic in `lib/shared/billing.ts` (tested in `tests/billing.test.mjs`), server in `lib/server/billing.ts` and `lib/server/payments.ts`, types in `types/billing.ts`.

- `companies.subscription` jsonb: `{mode: contract|plan|none, planId, seats, period, anchor, until, paid}`. Every existing and new company starts on `contract` (no limits); personal and guest companies are always contract. The superadmin changes it on `/admin/company/[id]` (`CompanyBillingCard`: mode, plan, seats, period, until; manual analyses with a reason, `analysis_credits` reason `manual`), audited `company_billing` / `company_credits`.
- Limits: a plan gives `analyses × seats` per monthly cycle from `anchor` (`cycleOf`); packs (`analysis_credits`, never expire) are spent after the plan's analyses run out (`usageSource`). `reserveAnalysis` (in `/api/analyze`, `/api/analyze/jobs` and the retry) reserves one analysis before it starts, in a transaction with a lock on the company: an `analysis_usage` row (plan or pack, a pack also gets a `-1` credit with note `usage:<id>`); with nothing left it answers 402 `code: "billing"` (the job keeps its payload as `failed`, so «Повторити» works after a purchase). `releaseAnalysis` gives the reservation back when the analysis fails or returns the demo; `attachUsage` links the report. Only new analyses stop: reports, clients, PDF keep working. Blocked managers see `BillingBlock` on the form with «Нагадати адміністратору» (`POST /api/billing/remind`, once per 24 h per company, `notifyUser` to admins). Admins see `BillingBanner` in `AppShell` 5 days before `until` and after it.
- Seats count managers and team leads (`SEAT_ROLES`, `takesSeat`; owner's decision 2026-12-17: active ones plus pending invites, `activeManagers`); admin and the expert are free. `seatCheck` blocks invites, activation and role changes from a free role to a seat role when the seats are full; manager ↔ lead does not need a new seat.
- `/billing` (permission `billing`, company admin): status, plan picker (period, seats ≥ current managers), packs, order history; `CheckoutDialog` picks the provider (`providerOptions`: Ukraine — WayForPay, LiqPay (UAH at the NBU rate, `chargeIn`), Stripe (USD), invoice; Poland — Stripe (PLN) and invoice). `POST /api/billing/checkout` creates a `billing_orders` row (id `ls` + 16 hex) and returns the provider URL or `/billing/invoice/<id>` (printable, number `LS-YYYY-NNNN`, valid `INVOICE_VALID_DAYS`). Prepaid periods, no automatic recurring charge. Paying the same active plan extends from `until`; a different plan or seat count starts a new period with a pro-rata credit for all prepaid time (`prorationCredit`, from the full period price stored in `subscription.paid`), refused when it would make the price negative. The order keeps the credit and a snapshot of the subscription (`subscriptionKey`); `markOrderPaid` refuses an order with a credit when the subscription changed or it is older than `INVOICE_VALID_DAYS` (`staleOrder`): the order becomes `failed` / `stale_plan`, superadmins are notified (`billing_problem`), and the superadmin sets the plan by hand. A card payment that arrives on a cancelled order is flagged the same way. The superadmin cancels and marks paid only invoices. New plans get a random id on the server; a plan that a company uses cannot be deleted, only switched off. Seats: a repeat invite to the same email does not count twice. `billing_orders` survive company deletion (`company_id` set null).
- Webhooks `/api/billing/hook/{wayforpay|liqpay|stripe}` verify the signature (WayForPay HMAC-MD5 and the `accept` answer, LiqPay sha1 or sha3-256, Stripe `t=,v1=` HMAC-SHA256 with 300 s tolerance) and call `markOrderPaid` (amount and currency must match, else `failed` / `amount_mismatch`), which extends the plan or adds the pack in one transaction and runs the `onOrderPaid` hook (guest orders). Invoices are marked paid by the superadmin in `/admin` → «Рахунки». Audit: `billing_checkout`, `billing_paid`, `billing_cancel`, `billing_prices`, `billing_remind`. All three providers were built from their official docs and verified only against the code; check each in test mode before selling.

## Repair shops

Stage 1 of feature 10 (mock: Design "LotScope — СТО, партнери і оплата за авто (макет)", boards 10.1–10.3): every company keeps its own repair shops; there is no shared directory across companies. Pure logic in `lib/shared/shops.ts` (tested in `tests/shops.test.mjs`), server in `lib/server/shops.ts`, types in `types/shops.ts`, labels in `config/shops.ts`.

- Tables: `repair_shops` (company, name, city, phone, contact, email, `specs` text[] of `body|paint|frame|electrics|ev|mechanics`, `rate` per hour in the company currency ($ for Ukraine, zł for Poland, null = company rate), `price_level` low|mid|high, `rating` 0–5 (0 = none), note, `active`), `shop_requests` (one row per report and shop, unique `(report_id, shop_id)`; `shop` jsonb snapshot of name/city/phone so answers survive a deleted shop; `token_hash` SHA-256, `expires_at` = `SHOP_LINK_DAYS` 14, `quote` jsonb `{amount, currency uah|usd|pln, amountUsd, days, comment, name, at}`).
- Settings: card «СТО-партнери» on `/settings` (`#shops`, `ShopsSettings`, permission `settings`): list with specialisations, rate, price level, rating and number of answers; inline form; switching a shop off keeps its old answers. `GET/POST /api/shops`, `PUT/DELETE /api/shops/[id]` (at most `MAX_SHOPS` 100), audited `shop_add`, `shop_edit`, `shop_delete`.
- Matching (`shopNeeds`, `matchShops`): the report needs `body` when any part is worked on or the repair is above 0, `paint` when any part is replaced, repaired or painted, `frame` for medium or high structural risk, `ev` for electric cars, `electrics` for deployed airbags or wiring/sensor/battery parts, `mechanics` for engine, radiator, suspension or gearbox parts (Ukrainian, Polish and English word starts). Shops that cover every need are shown first (up to `SHOP_SHOWN` 3, by covered needs, then rating); when none covers all, the best partial ones are shown with «немає: …». Clients have no city field, so the city is shown but not used for matching.
- Shop repair range (`shopRepairRange`): the AI does not split labour from parts, so `SHOP_LABOR_SHARE` (40 %) of the current repair range is treated as labour and scaled by `shop rate / company rate` (`laborRateUsd`, or `plLaborPln` in Poland), rounded to 50 $. It is an estimate; the shop's own quote is the real figure.
- Report (`RecommendedShops`, `#shops`, after «Ваші схожі випадки»): `GET /api/reports/[id]/shops` (report in scope; not for pending or demo reports) returns needs, matches, how many active shops were skipped, the company rate and every request with its quote (`shopCards` joins matches with their latest request and keeps answers of shops that no longer match). «Для себе» shows specialisations, price level, rating, the shop range with «Врахувати в розрахунку», the quote with «Врахувати $X у розрахунку» (both put the range into the edit draft, like similar cases), the request status, «Надіслати в СТО» / «Надіслати ще раз» (permission `pdf`) and «Подзвонити». «Для клієнта» and `PrintReport` (`ShopsPrint`; client PDF titled «Рекомендований СТО») show only name, city, phone and the shop quote; rate, price level, rating and the shop range stay internal (the shop range is printed only in the internal PDF). The public `/r/[token]` page does not show shops.
- Sending (`POST /api/reports/[id]/shops` with `shopId`, audited `shop_request`): creates or renews the request for that shop (a new token and 14 more days; the old link stops working, the quote stays) and returns the URL `/s/<token>` once; `SendToShopDialog` shows it with copy and Telegram/Viber/WhatsApp/Email buttons (`messageLink` with the shop phone and email; channels that cannot take text copy the message first).
- Shop page `/s/[token]` (in `PUBLIC_PATHS` and the proxy list; `GET/POST /api/public/shop/[token]`, photos via `/api/public/shop/[token]/photo/[n]`): company brand, who asks, car facts (mileage, engine, auction damage, VIN), photos, impact zone, structural risk, airbags, parts with actions and notes, missing views. No bid, market price, LotScope repair estimate, part costs or client data. The shop enters price (грн or $ in Ukraine, zł or $ in Poland), working days, comment and name (`normalizeQuote`; `amountUsd` is computed at the moment of saving from the NBU/NBP rates of `costSettings`) and can change it until the link expires. Saving audits `shop_quote` (no actor) and notifies the requester (`notifyUser`, «СТО відповіло», link `/report/<id>#shops`). An expired link shows only a notice (the API returns no car data, shop or quote then), and a link stops working when its shop is deleted or switched off. Lot number and auction are not sent, so the shop cannot look up the bid.

## Telegram guest mode

People without an account can send the bot a Copart/IAAI link, lot number or VIN (mock: Design "LotScope — Оплати і гість у Telegram (макет)", board Telegram). On by default only when the superadmin sets guest prices or free reports in «Ціни» → «Гість у Telegram» (`freePerUser`, `dailyCap` of free reports for all guests, `fullReportUsd`/`fullReportPln`); needs `ANTHROPIC_API_KEY` and `AUCTION_API_KEY` (`guestReady`), never runs the demo. Code: `lib/server/guest.ts`, `lib/shared/guest.ts` (tested in `tests/guest.test.mjs`), bot routing in `telegramBot.ts` (a chat that is not a linked user or a portal chat is a guest).

- Concurrency: `runGuestReport` claims the row (`pending` → `running`); a second «Повний звіт» within an hour answers that the link was already sent; a second payment for an already paid report is flagged `guest_refund`. The daily cron step `guests` (`cleanupGuestReports`) deletes guest reports and photos 30 days after creation when unpaid or after `expires_at` when paid. LiqPay `sandbox` counts as paid only outside production.
- Tables: `telegram_guests` (language from Telegram, `ref` from `/start g_<code>`, `used` free reports, `awaiting`), `guest_reports` (`token`, `query`, `status waiting|pending|running|done|failed`, `paid`, `expires_at` = paid + `GUEST_DAYS` 30), `leads`. Guest reports are stored in `reports` of the companies `guest-ua` / `guest-pl` (`kind = 'guest'`, created by `ensureGuestCompany`, not listed anywhere in the console, not in the benchmark).
- A free report is reserved atomically (`used < freePerUser`), runs in `after()` from the webhook (`maxDuration` 300): provider lot and up to 12 photos, `runAnalysis` with the guest company's rates, then a short message (`guestShortText`: verdict, score, zone, repair, turnkey, main risk, free left) with «Повний звіт · price» and «Демо для компанії». A failed lookup or analysis gives the free report back. One pending report per guest at a time.
- Without free reports (or after the daily cap) the bot stores the query as `waiting` and offers the full report. «Повний звіт» creates a `guest` order (first enabled card provider for the market, UAH at the NBU rate for WayForPay/LiqPay) and sends the pay link; the paid hook (`registerGuestHooks`, registered in the billing webhook and admin billing routes) marks the report paid, records a `paid` lead, sends the link `/g/<token>` or runs the analysis first. A failed paid analysis tells the guest the money will be returned and notifies superadmins (`guest_refund`); refunds are manual.
- `/g/[token]` (public, in `PUBLIC_PATHS` and the proxy list) shows `SharedReportView` with `full` (`FullCost`: every cost line, max bid when there is a market price, missing views); unpaid or still running shows a waiting card that polls, expired shows a notice. Photos via `/api/public/guest/[token]/photo/[n]`.
- «Демо для компанії» (or `/demo`) asks for a phone (request_contact button) or company name and saves a `demo` lead, notifying superadmins. `/admin` → «Ліди» (`LeadsTable`, `GET /api/admin/leads`, `?format=csv`) shows counts and leads. Audit: `guest_report`, `guest_lead`, `guest_refund`.

## Feature switches and Carfax files

- `src/config/features.ts` holds `FEATURES` (code switches, change and redeploy): `marketPriceAuto` (AUTO.RIA market price) and `vinHistoryAuto` (automatic VIN history: VinAudit + provider auction history). Both are `false` since 2026-11-07 because they cost money: the form hides `MarketPrice` and `VinHistoryPanel`, `useVinHistory` does not call the API, `/api/market` answers `configured: false`, `/api/history` POST answers `configured: false` and GET returns `enabled`. Step 5 of the form is then "Звіт Carfax чи AutoCheck" with only `HistoryUploader`.
- Carfax/AutoCheck files are stored with the report: after `POST /api/reports` the client (`attachHistoryDocs` in `store.ts`) sends each file to `POST /api/reports/[id]/file` (author only, max 4, one file per request to stay under the Vercel 4.5 MB body limit, PDF up to 3 MB in `HistoryUploader`). `parseHistoryDoc` (`lib/server/reports.ts`) checks the declared type against magic bytes (PDF, JPEG, PNG, WEBP) and cleans the name. Rows go to `report_files`, metadata `{n, name, mediaType}` is appended to `reports.body.historyDocs`, and `rowToReport` turns it into `historyDocs: [{name, mediaType, url}]`. `GET /api/reports/[id]/file/[n]` serves the file with the report scope check, `nosniff` and `content-disposition: inline`. Unsaved reports keep data URLs and open them as blobs (`components/report/HistoryDocs.tsx`). New reports start with `historyDocs: []`, so a name in `historyFiles` without a stored doc is shown as "не вдалося зберегти"; old reports without `historyDocs` show nothing.
- `next.config.ts` adds security headers to every response (HSTS, `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'; base-uri 'self'`, `nosniff`, Referrer-Policy, Permissions-Policy, `X-Robots-Tag: noindex`) and `poweredByHeader: false`; `app/robots.ts` disallows everything and `proxy.ts` skips `robots.txt`. Do not add a strict CSP without testing the theme boot script and the PDF viewer.
- Copyright «© ТОВ «ПАВ ІТ», 2026» (`Copyright` component, text from `config/brand.ts`, year range via `copyrightText`) is shown under the auth form (`AuthLayout`) and under the account block in `Sidebar` and `MobileNav`. It is deliberately not in the client PDF report, which carries the client company's brand.
- `.env.production.example` is the template of production variables to paste into Vercel.
- Lot photos from the provider: `/api/lot` no longer embeds them; it returns up to 20 links `/api/lot/photo?u=<url>&s=<sig>` (`lib/server/lotPhotos.ts`), where `s` is an HMAC of the URL keyed with the caller's session token, so the proxy only serves URLs the server handed to that session (`safePhotoUrl` also allows only public https hosts). The client loads them 4 at a time and compresses them like uploaded photos. This keeps each response small (Vercel also limits responses to 4.5 MB).
- Report header: "Друкувати" (`window.print()`, the print CSS) and "Завантажити PDF", which builds a real file in the browser (`lib/client/pdf.ts`): it clones `PrintReport`'s `article.sheet` into an off-screen `.pdf-capture` container (light palette in `globals.css`, letter-spacing off, `first-letter:uppercase` applied to the text because the renderer ignores it), renders it with `html2canvas-pro` and slices it into A4 pages with `jspdf`. `pageBreaks` cuts only between blocks (`.avoid-break`, rows, paragraphs, images…) and never right after a heading. The PDF is an image (text is not selectable). The file name is ASCII (`2020 BMW X3 lot 123.pdf`) because Cyrillic download names were dropped by Chromium in tests. Both buttons send the `pdf` audit event for saved reports.

## Market and parts prices

- `/api/market` (`lib/server/autoria.ts`, pure helpers in `lib/shared/autoriaMatch.ts`): AUTO.RIA API (`api_key` query param). Marks and models dictionaries (`/auto/categories/1/marks`, `/auto/categories/1/marks/{id}/models`) are cached in memory and in `market_cache` for 30 days. The price comes from the documented average price endpoint `GET /auto/average_price?marka_id&model_id&yers` (response `total`, `arithmeticMean`, `interQuartileMean`, `percentiles`, `prices`, `classifieds`; 400 `{"message":"Not Enough Data"}` when the sample is too small). We request the exact year; if it has fewer than 5 prices we add year−1 and year+1 and compute median and quartiles from the merged `prices` (`statsFrom`). One lookup costs 1–3 requests (the free key allows about 30 per hour and 1000 per month, and going over blocks the key for a while), the result is cached 7 days. The endpoint does not filter damaged or uncleared cars, the UI says so. HTTP-200 `noticeData` errors, 4xx `{error:{code,message}}`, `OVER_RATE_LIMIT`/429 and non-JSON answers are logged with `[autoria]` (without the key) and shown as a friendly message. The previous search + `/auto/info` approach used up to 11 requests per lookup and hit the hourly limit; it was removed. Verified only against a local mock built from the README of ria-com/auto-ria-rest-api; check one real lookup and the `[autoria]` log after setting `AUTORIA_API_KEY`.
- `/api/parts` (`lib/shared/partsPricing.ts`, `components/report/PartsPrices.tsx`): Claude with the server `web_search` tool limited to allegro.pl, olx.ua, olx.pl prices the `replace` parts. Offers whose URL did not appear in the search results are dropped. Code converts currencies, adds Polish delivery (`partsDeliveryPlUsd`) and labor (`laborHours × laborRateUsd`, paint per panel), and computes the revised repair range as the AI range plus the per-part difference. "Застосувати до розрахунку" puts that range into the edit draft. Results are stored in `report.partsSearch` for saved reports. Allegro and OLX have no public search API for third parties (Allegro limits `GET /offers/listing` to verified partner apps), so do not scrape them.

## Prompt and schema (`src/lib/server/prompt.ts`)

`SYSTEM_PROMPT` is written in English and explains the situation to the model: who uses the
report, why accuracy matters, which areas auction photos usually hide, that repair prices must
be Ukrainian, and that listing details are typed by a human and may contradict the photos.
The model returns every text field in Ukrainian.

`ANALYSIS_SCHEMA` is the JSON schema of the response. Structured output limitations:
`minimum`, `maximum` and `minLength` are not supported, so ranges are checked in `normalize.ts`.

If you change the schema, update `types/report.ts` (`Analysis`), `normalize.ts` and `demo.ts` together.

## Theme

A light business SaaS interface (mocks: Design artifact "LotScope — нові моки UI"), a dark theme on demand, a light document on paper.

- UI kit: daisyUI 5. Build new UI from its components (`btn`, `card`, `badge`, `alert`, `modal`, `dropdown`, `menu`, `navbar`, `breadcrumbs`, `dock`, `stat`, `steps`, `list`, `timeline`, `tabs`, `input`, `textarea`, `checkbox`, `progress`, `loading`, `skeleton`, `indicator`, `avatar`, `kbd`, `status`) with daisy colors (`primary`, `secondary` = lime, `neutral` = dark chrome, `base-100/200/300`, `success`, `warning`, `error`, `info`). The themes are named `light` and `dark`, so the existing `data-theme` on `<html>` switches them; the dark navigation parts set `data-theme="dark"` on their own element. `AppShell` sets `--color-primary` to the company accent. Shared primitives already map to daisy: `Button` (`btn`), `Notice` (`alert alert-soft`), `Segmented` (`tabs tabs-box`), `StatTile` (`stat`), `StatusPill` (`badge`), `ConfirmDialog`, `QuickContact`, `OutcomeDialog` and `CommandPalette` (`modal`), `Toast` (`toast` + `alert`), `Menu` (`dropdown` + `menu`). Text fields use `input w-full` / `textarea w-full` (the old `.control` class is gone). Our own `.card` keeps block layout (`:where(.card)` and `.card figure` overrides in `globals.css`), so a daisy `card-body` is optional; put icons that sit inside an input on `z-10`. `Select` and `Combobox` stay custom (ARIA listbox) with daisy colors.

- Icons: Lucide only, one look everywhere. `globals.css` sets `svg.lucide { stroke-width: 1.75 }` and sizes inside controls (18px in `btn` and `menu`, 16px in `btn-sm`/`btn-xs`, 20px in `btn-lg`, 14px in `badge`, 24px in the phone "+" `btn-fab`), so per-icon `strokeWidth` and size classes there are overridden. No text glyphs as icons ("+", "→", "✓"): use `Plus`, `ArrowRight`, `Check`.
- Loading: page-level waits use `PageLoader` (`components/ui/Loader.tsx`): a full-screen overlay rendered into `document.body` through a portal (`bg-base-100/80` + blur, big daisy `loading-ring`, primary color on light and lime `secondary` on dark, "Завантажую…" or a custom label). It covers the session load in `AppShell`, route changes (`app/loading.tsx`), the first data load of every page (report, public report, reports, clients, client, today, activity, sales, audit, settings, admin, compare, expert, me), the search page while the first page of a search loads (`searching`) and `LotFinder` while it looks up a lot and its photos. Data that reloads later (filters, "Показати ще") keeps the page and shows a ring in the button. Inline `Loader` (`size="sm"` row or block) stays only for dialogs, `ClientPreview`, `ClientMatches` and `ClientHistory`. Buttons use `<span className="loading loading-ring loading-sm" />` (xs/sm/md), never a spinning `LoaderCircle`. Skeletons stay only in the navigation and the user block.
- Audit badges use explicit theme colors (`bg-info/15 text-info`, `bg-base-content/10 text-base-content`…) so they stay readable in the dark theme; do not use `badge-neutral` with `badge-soft` (the dark neutral is near-black).
- Password fields in `AuthForm` (login, invite, reset) have an eye button that toggles the field between hidden and shown (`aria-pressed`, keeps focus); Edge's own reveal button is hidden in `globals.css`.
- Auth pages: the right half is the cars photo only (`AUTH_PHOTO` as a CSS background, so a blocked image leaves a dark panel instead of a broken-image icon), no text over it.
- Layout: `AppShell` renders a 64px top bar and a 248px (72px collapsed) dark sidebar on `lg+`, and a 56px dark header with a drawer and the bottom bar on phones; content is `max-w-[1280px]` (see "App shell"). The navigation is always rendered on app pages: while `/api/auth/me` loads it shows a skeleton, if it fails it keeps the shell, shows a notice and retries every 5 s, and without a session it redirects to `/login`. Page content renders only once the user is known. Auth pages (`/login`, `/invite`, `/forgot-password`, `/reset-password`) use `AuthLayout` (form left, photo right, no theme toggle).
- No native dropdowns: use `Select` (`components/ui/Select.tsx`: button with `role="combobox"`, listbox rendered in a portal with fixed position so cards with `overflow-hidden` do not clip it, flips upward near the bottom, keyboard: arrows, Home/End, Enter/Space, Escape, type-ahead) instead of `<select>`, and `Combobox` (`minChars={0}` shows the whole list on focus) instead of `<datalist>`. Inputs use daisy `input`; set `background-color` on them, never the `background` shorthand.
- External links go through `OutLink` (`components/ui/OutLink.tsx`, type `OutboundLink`). Carfax and AutoCheck are geo-blocked from Ukraine and have no working deep link by VIN, so `lib/shared/historySites.ts` points to VIN-entry pages, marks them `note: "VPN США"` (shown as a badge) and lists carVertical and ClearVIN first because they work from Ukraine. Every history link sets `copy: vin`: the click copies the VIN and shows a short toast. Never link to `Report.cfx?vin=` or `autocheck.com/vehiclehistory/?vin=`.
- Lots without an auction date are still active and can be analysed. `newestHistory` (`lib/shared/auction.ts`) returns an undated, not-sold history entry first (that is the current listing), then the newest by `sale_date`/`auction_date`; `salePricesFrom` passes `datedOnly` so sold prices still come from dated sales. The search table shows «дата ще не призначена» for them.
- Look: Inter for text and Manrope for headings and big numbers (`@fontsource-variable/inter`, `@fontsource-variable/manrope`; Polish market keeps Barlow), warm ground `#f4f3ef`, dark chrome `--chrome` with lime `--lime` accents for navigation, page title 30px/800 with `-0.02em`, cards white with a 1px `--line` border and 16px radius, buttons 40px high with 10px radius, statuses as pills with text. The logo square is lime `#c8f542`; the default brand/accent color is `#2b59ff`.
- `Settings.theme` is `light | dark | system`, default `system` (follows the browser / OS `prefers-color-scheme`). The user menu in the top bar (or the drawer on phones) toggles light/dark; settings have all three. The choice lives in `lotscope.prefs.v1` with `themeSet: true` only after the person picks a theme; without that marker (including old prefs that stored the former default `light`) the browser theme is used. `useResolvedTheme` sets `data-theme` on `<html>`; `THEME_BOOT_SCRIPT` in the layout `<head>` sets it before paint the same way.
- Light values live in `:root`, dark ones in `:root[data-theme="dark"]` in `globals.css`. When you add a color variable, define it for light, dark and print.
- `accentText(hex, theme)` darkens light brand colors on the light theme so text stays readable.

- All colors are CSS variables exposed to Tailwind through `@theme inline`. Classes: `bg-paper`, `bg-surface`, `bg-panel2`, `border-line`, `border-line2`,
  `text-ink`, `text-on-ink`, `text-muted`, `text-faint`, `bg-scrim`, `text-good|warn|bad`,
  `bg-good-bg|warn-bg|bad-bg`.
- The `@media print` block redefines these variables to light values. So do not use hard-coded
  `bg-white`, `text-white` or `bg-black` for interface elements — use the theme variables.
  The exceptions are captions over photos (`bg-scrim text-white`) and auction badges (white text on `AUCTIONS[x].color`).
- Company brand color: `AppShell` sets `--accent`, `--accent-ink` (text on an accent background)
  and `--accent-text` (accent-colored text) via `lib/shared/color.ts`. Classes:
  `bg-accent`, `text-accent-ink`, `text-accent-text`. For text and borders use `accent-text`,
  not `accent`: a company may pick a light color.
- Accent should be rare: primary buttons, the active progress, the most likely scenario.
- Chart colors `--series-1..4` are validated for color-vision-deficiency separation, separately
  for the dark and light backgrounds. Do not change them by eye.
- Status is never conveyed by color alone: there is always an icon or a label next to it.
- `.no-print` hides an element on paper, `.print-only` shows it only on paper.
- No native browser dialogs: use `confirmDialog({ title, message, confirmLabel, tone })` from `components/ui/ConfirmDialog.tsx` (host mounted in `AppShell`) instead of `window.confirm`/`alert`, `Lightbox` for photos, and forms use `noValidate` with in-app error messages instead of browser validation bubbles.

Lot details are shown to people in Ukrainian through `lib/shared/lotText.ts`: auction damage codes (`damageText`), title types with the state or province (`titleInfo`, `titleText`), run status (`RUN_TEXT`), mileage in km with miles and correct plural (`mileageText`, 10 miles or less is shown as "пробіг не вказано"), and `lotDescription` (short sentences for the "Про авто" block on screen and under the title in the PDF). The stored lot keeps the original auction values; only the display is translated. Unknown codes are shown as they are. The report header chips stay short (`mileageShort`, title label, primary damage); the full text lives only in "Про авто".

The report exists in two views built from the same data: the on-screen one in
`report/[id]/page.tsx` and the printed one in `components/report/PrintReport.tsx`. When you add a block to the
report, add it to both.

## Storage (`src/lib/client/store.ts`)

Reports (`reports` + `report_photos`) and company settings (`companies.settings`, jsonb) are in
Postgres. `store.ts` keeps the same synchronous API as before (`useReports`, `useSettings`,
`saveSettings`, `getSettings`, `updateReport`, `deleteReport`, `useHydrated`) as a client cache:
it loads `/api/reports` and `/api/settings` when the signed-in user changes (`onUserChange` in
`me.ts`), updates optimistically and syncs in the background. `useHydrated()` is true once the
first load finished. Only `theme` and `expertName` stay in `localStorage` (`lotscope.prefs.v1`).
`saveReport(report, persist)` stores to the server when `persist`, otherwise keeps an in-memory
report with id `tmp-…` (users without the `save` permission). Report photos are served by
`/api/reports/[id]/photo/[n]` as private images, so `Report.photos` are URLs for saved reports
and data URLs for unsaved ones. A report is visible to its author, to a team lead when the author is in the lead's team (`lib/server/scope.ts`), and to roles with `reportsAll`
(company admin, expert).

## Accounts and access

Companies pay under a contract outside the app («Договір», the default) or inside it (see «Payments»). Access is invite-only.

- Auth is hand-written: scrypt password hashes (`lib/server/password.ts`), random session tokens stored as
  SHA-256 in `sessions`, httpOnly cookie `ls_session` (Secure when the request is https).
  `src/proxy.ts` only checks that the cookie exists and redirects pages to `/login`;
  every API route checks the session with `requireUser(permission?)`. Login has an in-memory rate
  limit (8 attempts / 15 min per email).
- Roles (`src/lib/shared/roles.ts`): `superadmin` (derived from `ADMIN_EMAILS`, not stored), `admin`
  (company admin), `lead` (team lead), `manager`, `expert`, `user` (legacy personal accounts, no new ones are created). The permission
  matrix is `MATRIX`; `can(actor, permission)` checks only the role.
  `requireUser("permission")` enforces it on the server (401 `code: session`, 403 `code: suspended` or `forbidden`).
  The client hides navigation and redirects by `routePermission` in `AppShell`. The company admin deliberately cannot search or analyze (change `MATRIX` to widen it).
- Getting access: invites are sent by email. The superadmin creates a company on `/admin` with its name and the admin's email; on the company page the superadmin invites `admin`, `manager`, `expert` by email and deletes profiles; the company admin and leads invite on `/team`. There is no seat limit. Lessons are written by `expert` only.
- Invites (`inviteByEmail` in `lib/server/members.ts`): email is required and normalized; an email that already belongs to a user answers 409; a new invite for the same email in the company cancels the previous pending one (that is how "resend" works, tokens are stored only as SHA-256). The link `APP_URL/invite/<token>` (7 days, one use) is mailed with `inviteEmail` (`lib/server/mail.ts`) through Resend, and the API always returns `{url, days, email, emailed}` so the UI (`components/team/InviteResultBox.tsx`) shows "Запрошення надіслано" or a warning with the link to copy when mail is not configured or failed. `invites.email` binds the invite: `/api/auth/accept` GET returns it and the invite page shows it prefilled and read-only, POST accepts only that email (400 otherwise), and Google sign-in with an invite for another email goes back with `google_wrong_email`. Old invites without email still work for any address. Pending invites with email, role, team and expiry are listed by `PendingInvites`. Verified against a local Resend mock only.
- Teams: `teams (id, company_id, name)`, `users.team_id`, `invites.team_id`. The company admin creates and deletes teams on `/team`, invites `lead` (team required), `manager` (team optional) or `expert` (no team), and changes anyone's role and team. A `lead` has search, analyze, save, pdf, `team` and `activity`, but every list is scoped to `users.team_id = lead.team_id`: `/api/reports` and report photos (`lib/server/scope.ts`), `/api/activity` (members and log), `/api/team` (members, invites). A lead can invite only `manager` into his own team and activate, deactivate or delete only managers of his team; creating teams and changing roles or teams answers 403. A lead without a team sees only his own reports.
- No public registration: `/register` and `/api/auth/register` are removed. Google sign-in without an invite works only for existing users or `ADMIN_EMAILS` (creates a personal "LotScope" company); everyone else is sent back with `google_noaccess`. `npm run user:password -- email` creates the superadmin account when the email is in `ADMIN_EMAILS` and does not exist yet. The login page shows `SALES_CONTACT`.
- DB SSL: `lib/server/dbssl.ts` strips `sslmode` from `DATABASE_URL` and uses `ssl: {rejectUnauthorized:false}` for non-local hosts (`DATABASE_SSL=off|verify` overrides); with `DATABASE_SSL_CA` it uses `{ca, rejectUnauthorized:true}`. `migrate.mjs` and `set-password.mjs` do the same. The CA path was not tested against a real Supabase project.
- The end of `db/schema.sql` enables RLS on every table in `public` and, when the Supabase roles `anon`/`authenticated` exist, revokes their privileges (also default privileges). The app connects as the table owner, so RLS does not affect it; a separate app role would need to own the tables or have `BYPASSRLS`. Deployment and security setup for Vercel, Supabase, DNS and mail: `docs/deploy.md`.
- Sessions last `SESSION_HOURS` (default 8, absolute from login, never extended; `currentUser` also checks `created_at + SESSION_HOURS`): DB `expires_at`, cookie expiry, a client timer in
  `AppShell` and `api()` redirect to `/login?error=session`.
- Suspension: `companies.suspended` makes `requireUser` answer 403 `suspended`, deletes sessions, and
  `AppShell` shows a block screen; people can still log in to see it.
- Audit: `audit(actor, action, target, detail)` writes `audit_log` (logins, analyses, lot openings, report
  save/delete/pdf, invites, user changes, team create/rename/delete and membership, suspension). Usage numbers on `/admin`, `/admin/company/[id]`, `/team` and `/activity` count `audit_log` rows with `action = 'analyze'`. The company admin sees the
  company slice on `/activity`, the superadmin everything on `/admin`. The PDF event is reported by
  the client (`/api/reports/[id]/event`).
- Action log ("Журнал дій", `/audit`, permission `audit`: superadmin = all companies, admin = company, lead = people of his team): `GET /api/audit?q=&group=&user=&period=&client=&before=` (50 per page, keyset by `id`, `format=csv` up to 5000 rows). `audit_log` also has `entity`, `entity_id` and `changes` (jsonb `[{field, from, to}]`); `audit(actor, action, target, detail, companyId, extra)` takes `extra` (`clientAudit(id, changes)`). Every client write records what changed: create, edit and delete (`clientChanges(before, after)` in `lib/shared/clientDiff.ts` compares contacts, source, channel, stage, owner, every wish field and the outcome), contacts and messages (kind, text, next step), next step done/undone (`client_step`), files, report linking and Telegram forwards. Values are stored raw and shown with `fieldLabel` / `changeValue`. Search looks in actor, target, detail, the changes JSON and action labels (`actionsMatching`); groups come from `auditGroupOf`. The client page shows "Історія змін клієнта" to people with `audit`.
- Password reset: `/forgot-password` → `/api/auth/forgot` (same answer whether or not the account exists; 3 per email and 10 per IP per hour, in memory) creates a random token, stores only its SHA-256 in `password_resets` (60 min, one use, previous unused tokens deleted) and sends a Resend mail (`lib/server/mail.ts`, `resetEmail`) with `APP_URL/reset-password?token=…`. `/reset-password` checks the token (`GET /api/auth/reset`), removes it from the address bar, and `POST /api/auth/reset` sets the new password in a transaction, marks the token used, deletes all sessions of the user and audits `password_reset`. Google-only accounts can set a password this way. Verified against a local Resend mock only.
- Lessons are in the database (`/api/lessons`, `lib/client/lessons.ts`); `/api/analyze` reads the
  newest 40 active lessons of the company itself. In the UI they are «Поправки експерта» (company rules that make damage and price estimates more accurate): never call them training, «навчання», «вчиться» or «уроки» in what users see; table and API names stay `lessons`.
- Product plan: `docs/LotScope_plan.md` (features in build order, open questions for the owner).

## Google sign-in

- Seats were removed: `companies.seats` stays in the schema but nothing reads it. Deactivating a person deletes their sessions and blocks password and Google login (`users.active`).
- Lot details with photos and comparables (`/api/lot`), VIN history (`/api/history`) and analyses are unlimited for roles that have the permission.
- Google sign-in: authorization code flow with PKCE and a `state` check, no extra libraries. `start` sets
  a 10-minute httpOnly cookie `ls_oauth` (state, verifier, invite token, `next`); `callback` exchanges the
  code, reads the profile from the userinfo endpoint over TLS and requires `email_verified`. An existing
  user with the same email is linked (`users.google_sub`); a new user joins through the invite; without an invite only `ADMIN_EMAILS` may sign up. Google-only accounts
  have no password hash. The Google flow was verified only against local mocks.

## Errors

User-facing text never mentions the backend: no environment variables, keys, database, server, providers or model vendors. Everything technical goes to logs.

- Every API handler is exported as `export const GET = route(handleGET)` (`lib/server/route.ts`). An unexpected exception becomes `{ error: "Щось пішло не так. Спробуйте ще раз." }` with status 500 and a `[api] METHOD /path` log line; a Postgres or connection error becomes `{ error, code }` with a `[db] …` log line (`lib/server/dberror.ts`): connect/schema → 503 "Сервіс тимчасово недоступний…", unique → 409, foreign key → 409, bad input → 400, statement timeout → 504.
- Schema drift (missing table or column, SQLSTATE 42P01/42703/42704/42883) triggers `applySchemaOnce()`, which runs `db/schema.sql`; GET requests and `/api/auth/me` are retried after it. Deployments where the build-time migration was skipped heal on the first request. `npm run db:migrate` is still the normal way.
- `fail(status, message, log)` returns a friendly message and logs `log` (`[api] status message detail`). Use it for third-party failures: Anthropic (key, limits, refusals), provider (`ProviderError(message, detail)`), AUTO.RIA (`RiaError`), parts search.
- Client: `api()` and the direct `fetch` callers use `responseMessage(url, status, data, fallback)`: the server's message is shown only if it is Ukrainian text, otherwise a status-based message; `userMessage(error, fallback)` maps network failures (`TypeError`) to "Немає з'єднання з інтернетом…", timeouts to "Відповідь затримується…", and never shows English exception text. Both log the raw details with the `[LotScope]` prefix in the browser console.
- `app/error.tsx` (in-app card with "Спробувати ще раз") and `app/global-error.tsx` (own document) catch render errors and log them.
- Configuration notices (demo mode, auction data, VIN history) say only that a feature is unavailable or not connected; the reason is in the server log.

## Next tasks

1. Run 5–10 lots with known real repair cost and compare against the estimates.
2. Feedback button on the report ("Оцінка неточна") and server storage for corrections.
3. Per-finder usage report for the pilot (data is already in `audit_log`).

## Roadmap for selling to companies

0. Payments: built (see «Payments»); verify each provider in its test mode with real keys.

1. Photos in object storage instead of `report_photos` text rows.
3. A contract template and a privacy policy for client companies.
5. Verify the auction data provider integration on a real key; add active-lot monitoring.
6. Automatic VIN history through an API provider (for example VinAudit / NMVTIS) next to the manual Carfax upload.
7. Real tiered auction fee tables and delivery rates by state and port.
8. Plug-in hybrids, automatic exchange rates.
9. Calibrating repair estimates against the company's real repair invoices.
