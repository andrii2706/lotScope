import path from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL не задано. Додайте його в .env.local.");
  process.exit(1);
}
const market = process.argv.includes("--pl") ? "pl" : "ua";
const { seedDemoCompany } = await import("../src/lib/server/demoSeed.ts");
const { pool } = await import("../src/lib/server/db.ts");
const res = await seedDemoCompany(market);
console.log(`Створено демо-компанію «${res.companyName}» (${res.companyId}).`);
console.log(`Пароль для всіх: ${res.password}`);
for (const u of res.users) console.log(`  ${u.role.padEnd(8)} ${u.email}  ${u.name}`);
await pool().end();
