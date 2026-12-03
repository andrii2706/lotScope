export type CompareDir = "min" | "max" | "none";

export function compareBest(values: (number | null)[], dir: CompareDir): Set<number> {
  if (dir === "none") return new Set();
  const present = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (present.length < 2) return new Set();
  const target = dir === "min" ? Math.min(...present) : Math.max(...present);
  if (present.every((v) => v === target)) return new Set();
  return new Set(values.flatMap((v, i) => (v === target ? [i] : [])));
}
