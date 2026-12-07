import { MAKES } from "./cars.ts";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const SKIP = /trailer|coach|motor ?home|bus\b|cycle|scooter|kit car|replica|custom/i;

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function vpicResults(raw: unknown): Record<string, unknown>[] {
  return isRec(raw) && Array.isArray(raw.Results) ? raw.Results.filter(isRec) : [];
}

export function displayMake(name: string): string {
  const v = name.trim().replace(/\s+/g, " ");
  if (!v) return "";
  const known = MAKES.find((m) => norm(m) === norm(v));
  if (known) return known;
  if (v !== v.toUpperCase()) return v;
  return v
    .split(" ")
    .map((w) => (w.length <= 3 && !/^[A-Z][a-z]/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase()))
    .map((w) => w.replace(/-([a-z])/g, (_, c: string) => `-${c.toUpperCase()}`))
    .join(" ");
}

export function makesFrom(raw: unknown): string[] {
  const out: string[] = [];
  for (const r of vpicResults(raw)) {
    const name = typeof r.MakeName === "string" ? r.MakeName : typeof r.Make_Name === "string" ? r.Make_Name : "";
    if (!name || name.length > 30 || SKIP.test(name) || /^\d/.test(name)) continue;
    out.push(displayMake(name));
  }
  return out;
}

export function modelsFrom(raw: unknown): string[] {
  const out: string[] = [];
  for (const r of vpicResults(raw)) {
    const name = typeof r.Model_Name === "string" ? r.Model_Name.trim().replace(/\s+/g, " ") : "";
    if (name && name.length <= 40) out.push(name);
  }
  return out;
}

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

export function mergeNames(...lists: string[][]): string[] {
  const seen = new Map<string, string>();
  for (const list of lists) {
    for (const name of list) {
      const key = norm(name);
      if (key && !seen.has(key)) seen.set(key, name);
    }
  }
  return [...seen.values()].sort(collator.compare);
}

export function yearsBetween(from: number, to: number, now = new Date().getFullYear()): number[] {
  const max = now + 1;
  const a = from >= 1981 && from <= max ? from : 0;
  const b = to >= 1981 && to <= max ? to : 0;
  if (!a && !b) return [];
  const lo = Math.min(a || b, b || a);
  const hi = Math.max(a || b, b || a);
  const years: number[] = [];
  for (let y = hi; y >= lo && years.length < 8; y--) years.push(y);
  return years;
}
