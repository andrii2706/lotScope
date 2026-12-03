import path from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));

const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
const secret = (process.env.TELEGRAM_WEBHOOK_SECRET || "").trim();
const app = (process.env.APP_URL || "").replace(/\/+$/, "");
const api = (process.env.TELEGRAM_API_URL || "https://api.telegram.org").replace(/\/+$/, "");

if (!token || !secret || !app.startsWith("https://")) {
  console.error("Потрібні TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET і APP_URL (https://...).");
  process.exit(1);
}

const call = async (method, body) => {
  const res = await fetch(`${api}/bot${token}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!data.ok) throw new Error(`${method}: ${data.description || res.status}`);
  return data.result;
};

await call("setWebhook", { url: `${app}/api/telegram/webhook`, secret_token: secret, allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
await call("setMyCommands", {
  commands: [
    { command: "today", description: "Кроки по клієнтах на сьогодні" },
    { command: "help", description: "Що вміє бот" },
    { command: "stop", description: "Відключити Telegram від LotScope" },
  ],
});
const me = await call("getMe", {});
console.log(`Webhook встановлено для @${me.username}: ${app}/api/telegram/webhook`);
