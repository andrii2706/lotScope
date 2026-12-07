import { CARS, MAKES } from "../shared/cars.ts";
import { displayMake, makesFrom, mergeNames, modelsFrom } from "../shared/vpic.ts";
import { mapVpicVin } from "../shared/vinDecode.ts";
import type { VinDecoded } from "@/types/auction";
import { cached, remember } from "./cache.ts";

const BASE = (process.env.VPIC_API_URL || "https://vpic.nhtsa.dot.gov/api").replace(/\/+$/, "");
const DAYS = 30;
const TIMEOUT_MS = 8000;
const TYPES = ["car", "multipurpose passenger vehicle (mpv)", "truck"];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const memory = new Map<string, { at: number; data: string[] }>();
const MEMORY_MS = 6 * 3600_000;

async function getJson(path: string): Promise<unknown> {
  const res = await fetch(`${BASE}${path}${path.includes("?") ? "&" : "?"}format=json`, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function remembered(key: string, load: () => Promise<string[]>): Promise<string[] | null> {
  const hit = memory.get(key);
  if (hit && Date.now() - hit.at < MEMORY_MS) return hit.data;
  const stored = await cached<string[]>(key, DAYS);
  if (stored?.length) {
    memory.set(key, { at: Date.now(), data: stored });
    return stored;
  }
  try {
    const data = await load();
    if (data.length) {
      memory.set(key, { at: Date.now(), data });
      await remember(key, data);
    }
    return data;
  } catch (error) {
    console.error("[vpic]", key, error instanceof Error ? error.message : error);
    return null;
  }
}

export async function carMakes(): Promise<string[]> {
  const list = await remembered("vpic:makes", async () => {
    const all = await Promise.all(TYPES.map((type) => getJson(`/vehicles/GetMakesForVehicleType/${encodeURIComponent(type)}`).then(makesFrom)));
    return mergeNames(...all);
  });
  return mergeNames(MAKES, list ?? []);
}

export async function carModels(make: string, years: number[]): Promise<string[]> {
  const key = MAKES.find((m) => norm(m) === norm(make));
  const own = key ? CARS[key] : [];
  const name = (key ?? make).trim();
  if (!name) return [];
  const slug = encodeURIComponent(name.toLowerCase());
  const lists = years.length
    ? await Promise.all(years.map((y) => remembered(`vpic:models:${norm(name)}:${y}`, async () => modelsFrom(await getJson(`/vehicles/GetModelsForMakeYear/make/${slug}/modelyear/${y}`)))))
    : [await remembered(`vpic:models:${norm(name)}`, async () => modelsFrom(await getJson(`/vehicles/GetModelsForMake/${slug}`)))];
  return mergeNames(own, ...lists.map((l) => l ?? []));
}

export async function decodeVinVpic(vin: string): Promise<VinDecoded | null> {
  const key = `vpic:vin:${vin}`;
  const stored = await cached<VinDecoded>(key, DAYS);
  if (stored) return stored;
  try {
    const decoded = mapVpicVin(await getJson(`/vehicles/DecodeVinValues/${encodeURIComponent(vin)}`), displayMake);
    if (decoded) await remember(key, decoded);
    return decoded;
  } catch (error) {
    console.error("[vpic] vin", error instanceof Error ? error.message : error);
    return null;
  }
}
