const CYRILLIC: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "h",
  ґ: "g",
  д: "d",
  е: "e",
  є: "ie",
  ж: "zh",
  з: "z",
  и: "y",
  і: "i",
  ї: "i",
  й: "i",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ь: "",
  ю: "iu",
  я: "ia",
  ы: "y",
  э: "e",
  ё: "e",
  ъ: "",
  ł: "l",
  "'": "",
  "’": "",
  "ʼ": "",
};

const LEGAL_FORMS = new Set(["tov", "fop", "pp", "pat", "prat", "llc", "ltd", "inc", "sp", "z", "o", "oo", "sa", "spolka", "gmbh"]);

export const REF_CODE_MAX = 32;
export const REF_CODE_RE = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;
export const REF_CODE_FALLBACK = "company";

export function refCodeFrom(name: string): string {
  const latin = Array.from(name.toLowerCase())
    .map((ch) => CYRILLIC[ch] ?? ch)
    .join("")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");
  const words = latin.split(/[^a-z0-9]+/).filter(Boolean);
  const meaningful = words.filter((w) => !LEGAL_FORMS.has(w));
  const slug = (meaningful.length > 0 ? meaningful : words).join("-").slice(0, REF_CODE_MAX).replace(/-+$/, "");
  return REF_CODE_RE.test(slug) ? slug : REF_CODE_FALLBACK;
}

export function refCodeCandidate(base: string, attempt: number): string {
  if (attempt <= 1) return base;
  const suffix = `-${attempt}`;
  return `${base.slice(0, REF_CODE_MAX - suffix.length).replace(/-+$/, "")}${suffix}`;
}

export function normalizeRefCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const code = input.trim().toLowerCase();
  return REF_CODE_RE.test(code) ? code : null;
}

export function poweredByLink(origin: string, refCode: string): string {
  const base = origin.replace(/\/+$/, "");
  return refCode ? `${base}/login?ref=${encodeURIComponent(refCode)}` : `${base}/login`;
}

export function hostOf(origin: string): string {
  try {
    return new URL(origin).host;
  } catch {
    return "";
  }
}
