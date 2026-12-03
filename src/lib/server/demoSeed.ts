import { randomBytes, randomUUID } from "node:crypto";
import { tx } from "./db.ts";
import { hashPassword } from "./password.ts";
import { DEMO_ANALYSIS, DEMO_ANALYSIS_PL } from "./demo.ts";
import { PL_DEFAULTS } from "../shared/defaults.ts";
import type { Analysis, LotInput, Verdict } from "@/types/report";
import type { ClientStatus } from "@/types/clients";

const DEMO_SOURCES = ["instagram", "referral", "autoria", "instagram", "site", "repeat", "facebook", "olx"];
const DEMO_CHANNELS = ["viber", "telegram", "phone", "whatsapp", "viber", "", "telegram", "phone"];
const id = () => randomUUID().replace(/-/g, "").slice(0, 16);
const DAY = 86_400_000;

interface CarSeed {
  year: number;
  make: string;
  model: string;
  fuel: LotInput["fuel"];
  engineCc: number;
  mileage: number;
  damage: string;
  bid: number;
  market: number;
  verdict: Verdict;
  score: number;
  repair: [number, number];
  actual?: number;
}

const CARS: CarSeed[] = [
  { year: 2019, make: "BMW", model: "X5 xDrive40i", fuel: "petrol", engineCc: 3000, mileage: 48000, damage: "Front End", bid: 14500, market: 39000, verdict: "caution", score: 68, repair: [3200, 5200], actual: 4100 },
  { year: 2020, make: "Audi", model: "Q7 Premium Plus", fuel: "petrol", engineCc: 2000, mileage: 39000, damage: "Rear End", bid: 15800, market: 37500, verdict: "buy", score: 81, repair: [1800, 2900], actual: 2600 },
  { year: 2018, make: "Toyota", model: "RAV4 Hybrid", fuel: "hybrid", engineCc: 2500, mileage: 61000, damage: "Side", bid: 9800, market: 24500, verdict: "buy", score: 77, repair: [1500, 2400], actual: 2900 },
  { year: 2021, make: "Tesla", model: "Model 3 Long Range", fuel: "electric", engineCc: 0, mileage: 27000, damage: "Front End", bid: 13200, market: 29000, verdict: "caution", score: 64, repair: [3800, 6500] },
  { year: 2017, make: "Volkswagen", model: "Passat SE", fuel: "petrol", engineCc: 1800, mileage: 82000, damage: "Hail", bid: 4300, market: 13800, verdict: "buy", score: 74, repair: [900, 1600], actual: 1300 },
  { year: 2019, make: "Ford", model: "Escape SEL", fuel: "petrol", engineCc: 1500, mileage: 55000, damage: "Front End", bid: 6100, market: 15900, verdict: "caution", score: 63, repair: [2100, 3600] },
  { year: 2020, make: "Hyundai", model: "Tucson Value", fuel: "petrol", engineCc: 2000, mileage: 41000, damage: "Rear End", bid: 7400, market: 19200, verdict: "buy", score: 79, repair: [1200, 2100], actual: 1750 },
  { year: 2018, make: "Mercedes-Benz", model: "GLC 300 4MATIC", fuel: "petrol", engineCc: 2000, mileage: 66000, damage: "Front End", bid: 12100, market: 27500, verdict: "avoid", score: 41, repair: [7800, 12500] },
  { year: 2019, make: "Honda", model: "CR-V EX", fuel: "petrol", engineCc: 1500, mileage: 58000, damage: "Side", bid: 8300, market: 21000, verdict: "buy", score: 76, repair: [1400, 2300] },
  { year: 2021, make: "Kia", model: "Sportage LX", fuel: "petrol", engineCc: 2400, mileage: 33000, damage: "Minor Dent/Scratches", bid: 9100, market: 20500, verdict: "buy", score: 85, repair: [600, 1100], actual: 950 },
  { year: 2016, make: "Nissan", model: "Rogue SV", fuel: "petrol", engineCc: 2500, mileage: 98000, damage: "Water/Flood", bid: 3100, market: 11500, verdict: "avoid", score: 32, repair: [4500, 8000] },
  { year: 2020, make: "Chevrolet", model: "Malibu LT", fuel: "petrol", engineCc: 1500, mileage: 47000, damage: "Front End", bid: 5200, market: 14800, verdict: "caution", score: 66, repair: [1900, 3300] },
];

const CLIENTS: { name: string; phone: string; status: ClientStatus; cars: string; budget: number; yearFrom: number; yearTo: number; step: string; dueDays: number }[] = [
  { name: "Олег Петренко", phone: "+380671234501", status: "searching", cars: "BMW X5", budget: 32000, yearFrom: 2018, yearTo: 2021, step: "Надіслати 3 варіанти лотів", dueDays: -1 },
  { name: "Ірина Коваль", phone: "+380501234502", status: "options", cars: "Toyota RAV4", budget: 22000, yearFrom: 2018, yearTo: 2020, step: "Обговорити звіт по RAV4", dueDays: 0 },
  { name: "Сергій Мельник", phone: "+380931234503", status: "bidding", cars: "Audi Q7", budget: 35000, yearFrom: 2019, yearTo: 2021, step: "Повідомити результат торгів", dueDays: 0 },
  { name: "Наталія Бондар", phone: "+380661234504", status: "new", cars: "Hyundai Tucson", budget: 18000, yearFrom: 2019, yearTo: 2021, step: "Перший дзвінок, уточнити бюджет", dueDays: 1 },
  { name: "Дмитро Ткаченко", phone: "+380971234505", status: "bought", cars: "Volkswagen Passat", budget: 14000, yearFrom: 2016, yearTo: 2018, step: "Надіслати трекінг доставки", dueDays: 2 },
  { name: "Анна Шевчук", phone: "+380631234506", status: "delivered", cars: "Kia Sportage", budget: 21000, yearFrom: 2020, yearTo: 2022, step: "", dueDays: 0 },
  { name: "Віктор Кравець", phone: "+380681234507", status: "searching", cars: "Tesla Model 3", budget: 27000, yearFrom: 2020, yearTo: 2022, step: "Пояснити різницю між Long Range і Standard", dueDays: -2 },
  { name: "Юлія Олійник", phone: "+380951234508", status: "lost", cars: "Mercedes-Benz GLC", budget: 25000, yearFrom: 2018, yearTo: 2020, step: "", dueDays: 0 },
];

function analysisFor(car: CarSeed, base: Analysis): Analysis {
  return {
    ...base,
    verdict: car.verdict,
    conditionScore: car.score,
    repairMinUsd: car.repair[0],
    repairMaxUsd: car.repair[1],
    damagedParts: base.damagedParts.map((p) => ({ ...p, photos: [] })),
    scenarios: base.scenarios.map((s, i) => ({ ...s, repairMinUsd: Math.round(car.repair[0] * (1 + i * 0.6)), repairMaxUsd: Math.round(car.repair[1] * (1 + i * 0.6)) })),
  };
}

export interface DemoSeedResult {
  companyId: string;
  companyName: string;
  password: string;
  users: { email: string; name: string; role: string }[];
}

export async function seedDemoCompany(market: "ua" | "pl" = "ua"): Promise<DemoSeedResult> {
  const suffix = randomBytes(3).toString("hex");
  const password = `demo-${randomBytes(6).toString("base64url")}`;
  const hash = await hashPassword(password);
  const companyId = id();
  const teamId = id();
  const companyName = market === "pl" ? `Demo: Auto Import ${suffix}` : `Демо: Авто Імпорт ${suffix}`;
  const people = [
    { key: "admin", name: market === "pl" ? "Anna Admin" : "Олена Адмін", role: "admin" },
    { key: "lead", name: market === "pl" ? "Piotr Kierownik" : "Андрій Керівник", role: "lead" },
    { key: "m1", name: market === "pl" ? "Kasia Menedżer" : "Ігор Менеджер", role: "manager" },
    { key: "m2", name: market === "pl" ? "Tomek Menedżer" : "Марта Менеджер", role: "manager" },
    { key: "expert", name: market === "pl" ? "Jan Serwis" : "Василь СТО", role: "expert" },
  ].map((p) => ({ ...p, id: id(), email: `demo-${p.key}-${suffix}@lotscope.demo` }));
  const by = Object.fromEntries(people.map((p) => [p.key, p]));
  const managers = [by.m1, by.m2, by.lead];
  const now = Date.now();
  const base = market === "pl" ? DEMO_ANALYSIS_PL : DEMO_ANALYSIS;
  const settings = {
    ...(market === "pl" ? PL_DEFAULTS : { market }),
    companyName: market === "pl" ? "Auto Import (demo)" : "Авто Імпорт (демо)",
    companyContact: "+380 44 000 00 00 · demo@lotscope.demo",
    goalAnalyses: 30,
    goalContacts: 60,
    goalDeals: 3,
  };

  const linked = new Map<number, { id: string; title: string; priceUsd: number }>();
  await tx(async (c) => {
    await c.query("insert into companies (id, name, kind, seats, settings) values ($1, $2, 'team', 10, $3::jsonb)", [companyId, companyName, JSON.stringify(settings)]);
    await c.query("insert into teams (id, company_id, name) values ($1, $2, $3)", [teamId, companyId, market === "pl" ? "Warszawa" : "Київ"]);
    for (const p of people) {
      await c.query("insert into users (id, email, name, password_hash, company_id, role, team_id) values ($1, $2, $3, $4, $5, $6, $7)", [
        p.id,
        p.email,
        p.name,
        hash,
        companyId,
        p.role,
        p.role === "admin" || p.role === "expert" ? null : teamId,
      ]);
      for (let d = 0; d < 20; d += 3) {
        await c.query("insert into audit_log (company_id, user_id, actor, role, action, created_at) values ($1, $2, $3, $4, 'login', $5)", [companyId, p.id, p.name, p.role, new Date(now - d * DAY - 8 * 3600_000)]);
      }
    }

    const clientIds: string[] = [];
    for (const [i, cl] of CLIENTS.entries()) {
      const cid = id();
      clientIds.push(cid);
      const owner = managers[i % managers.length];
      const created = new Date(now - (45 - i * 4) * DAY);
      await c.query(
        `insert into clients (id, company_id, owner_id, name, phone, status, wish, source, channel, created_at, updated_at, status_at)
         values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11, $11)`,
        [cid, companyId, owner.id, cl.name, cl.phone, cl.status, JSON.stringify({ cars: cl.cars, yearFrom: cl.yearFrom, yearTo: cl.yearTo, budgetUsd: cl.budget, maxMileageKm: 120000 }), DEMO_SOURCES[i % DEMO_SOURCES.length], DEMO_CHANNELS[i % DEMO_CHANNELS.length], created, new Date(now - i * DAY)],
      );
      const kinds = [["call", "telegram", "viber", "call"], ["viber", "call", "whatsapp", "viber"], ["instagram", "call", "telegram", "sms"]][i % 3];
      for (let k = 0; k < 3; k += 1) {
        const at = new Date(created.getTime() + (k + 1) * 5 * DAY);
        if (at.getTime() > now || (cl.dueDays < 0 && at.getTime() > now - 10 * DAY)) break;
        await c.query(
          `insert into client_events (id, client_id, company_id, user_id, author, kind, body, happened_at, next_done) values ($1, $2, $3, $4, $5, $6, $7, $8, true)`,
          [id(), cid, companyId, owner.id, owner.name, kinds[(i + k) % kinds.length], ["Уточнили бюджет і бажану комплектацію.", "Надіслав варіанти лотів, клієнт думає.", "Обговорили ризики по пошкодженнях."][k], at],
        );
      }
      if (cl.step) {
        await c.query(
          `insert into client_events (id, client_id, company_id, user_id, author, kind, body, happened_at, next_step, next_at) values ($1, $2, $3, $4, $5, 'call', $6, $7, $8, $9)`,
          [id(), cid, companyId, owner.id, owner.name, "Домовились про наступний крок.", new Date(now - (cl.dueDays < 0 ? 9 : 1) * DAY), cl.step, new Date(now + cl.dueDays * DAY + 2 * 3600_000)],
        );
      }
      if (cl.status === "bought" || cl.status === "delivered") {
        await c.query(`insert into client_events (id, client_id, company_id, user_id, author, kind, body, happened_at) values ($1, $2, $3, $4, $5, 'status', 'bought', $6)`, [
          id(),
          cid,
          companyId,
          owner.id,
          owner.name,
          new Date(now - (i + 3) * DAY),
        ]);
      }
    }

    for (const [i, car] of CARS.entries()) {
      const author = managers[i % managers.length];
      const created = new Date(now - (i * 4 + 1) * DAY - i * 3600_000);
      const lot: LotInput = {
        make: car.make,
        model: car.model,
        year: car.year,
        mileage: car.mileage,
        mileageUnit: "mi",
        fuel: car.fuel,
        engineCc: car.engineCc,
        batteryKwh: car.fuel === "electric" ? 75 : 0,
        auction: i % 2 ? "IAAI" : "Copart",
        lotNumber: String(41_000_000 + i * 7919),
        vin: "",
        primaryDamage: car.damage,
        secondaryDamage: "",
        airbags: car.verdict === "avoid" ? "deployed" : "not_deployed",
        titleType: "Salvage",
        runStatus: car.verdict === "avoid" ? "no_start" : "run_drive",
        notes: "",
        bidUsd: car.bid,
        marketPriceUsd: car.market,
      };
      const reportId = id();
      const client = CLIENTS.findIndex((cl) => cl.cars.split(" ")[0] === car.make);
      if (client >= 0) linked.set(client, { id: reportId, title: `${car.year} ${car.make} ${car.model}`, priceUsd: Math.round((car.market * 0.86) / 100) * 100 });
      const body = {
        lot,
        analysis: analysisFor(car, base),
        overrides: {},
        demo: true,
        model: "demo",
        comparables: null,
        historyFiles: [],
        historyDocs: [],
        vinHistory: null,
        ...(car.actual ? { actualRepair: { usd: car.actual, note: "", at: new Date(now - i * DAY).toISOString(), by: author.name } } : {}),
        ...(i === 1 || i === 6 ? { expert: { expert: by.expert.name, verdict: car.verdict, repairMinUsd: Math.round(car.repair[0] * 1.1), repairMaxUsd: Math.round(car.repair[1] * 1.05), parts: [], missedParts: "", comment: "Перевірив фото: оцінка близька до реальної.", lesson: "", lessonTag: "", useLesson: false, reviewedAt: created.toISOString() } } : {}),
      };
      await c.query("insert into reports (id, company_id, user_id, title, vin, body, created_at, client_id) values ($1, $2, $3, $4, '', $5::jsonb, $6, $7)", [
        reportId,
        companyId,
        author.id,
        `${car.year} ${car.make} ${car.model}`,
        JSON.stringify(body),
        created,
        client >= 0 ? clientIds[client] : null,
      ]);
      for (const action of ["analyze", "report_save"]) {
        await c.query("insert into audit_log (company_id, user_id, actor, role, action, target, detail, created_at) values ($1, $2, $3, $4, $5, $6, 'демо', $7)", [
          companyId,
          author.id,
          author.name,
          author.role,
          action,
          `${car.year} ${car.make} ${car.model}`,
          created,
        ]);
      }
    }

    for (const [i, cl] of CLIENTS.entries()) {
      const at = new Date(now - (i + 3) * DAY).toISOString();
      const deal = linked.get(i);
      const outcome =
        (cl.status === "bought" || cl.status === "delivered") && deal
          ? { kind: "bought", car: deal.title, reportId: deal.id, priceUsd: deal.priceUsd, at, note: "" }
          : cl.status === "lost"
            ? { kind: "lost", reason: "price", note: "Знайшов дешевший варіант на місцевому ринку.", at }
            : null;
      if (outcome) await c.query("update clients set outcome = $2::jsonb, status_at = $3 where id = $1", [clientIds[i], JSON.stringify(outcome), at]);
    }
  });

  return { companyId, companyName, password, users: people.map((p) => ({ email: p.email, name: p.name, role: p.role })) };
}

