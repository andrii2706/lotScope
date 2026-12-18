import { timingSafeEqual } from "node:crypto";
import { morningDigest, weeklyReport } from "@/lib/server/digest";
import { refreshAllMatches } from "@/lib/server/matches";
import { cleanupGuestReports } from "@/lib/server/guest";
import { createCarBills } from "@/lib/server/carBills";

export const maxDuration = 300;

function authorized(request: Request): boolean {
  const secret = (process.env.CRON_SECRET || "").trim();
  const given = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!secret || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

const kyivWeekday = () => new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Kyiv", weekday: "short" }).format(new Date());

export async function GET(request: Request) {
  if (!authorized(request)) return new Response("forbidden", { status: 403 });
  const only = new URL(request.url).searchParams.get("only");
  const result: Record<string, unknown> = {};
  const step = async (name: string, fn: () => Promise<unknown>) => {
    if (only && only !== name) return;
    try {
      result[name] = await fn();
    } catch (error) {
      console.error(`[cron] ${name}`, error);
      result[name] = { error: true };
    }
  };
  await step("cars", () => createCarBills());
  await step("matches", () => refreshAllMatches());
  await step("digest", () => morningDigest());
  await step("guests", () => cleanupGuestReports());
  if (kyivWeekday() === "Mon" || only === "weekly") await step("weekly", () => weeklyReport());
  return Response.json({ ok: true, ...result });
}
