import { query } from "./db.ts";
import { DEFAULT_SETTINGS } from "../shared/defaults.ts";
import { applyRates, currentRates } from "../shared/rates.ts";
import type { Settings } from "@/types/report";

export async function companySettings(companyId: string): Promise<Settings> {
  const rows = await query<{ settings: Partial<Settings> | null }>("select settings from companies where id = $1", [companyId]);
  return { ...DEFAULT_SETTINGS, ...(rows[0]?.settings ?? {}) };
}

export async function costSettings(companyId: string): Promise<Settings> {
  const settings = await companySettings(companyId);
  return applyRates(settings, await currentRates().catch(() => null));
}
