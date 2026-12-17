import { query } from "./db.ts";
import { SIMILAR_MIN, SIMILAR_PROMPT_LIMIT, matchSimilar, partKeys, similarPromptBlock } from "../shared/similar.ts";
import type { LotInput } from "@/types/report";
import type { SimilarCase, SimilarSource, SimilarTarget } from "@/types/similar";

interface SourceRow {
  id: string;
  created_at: Date;
  body: {
    lot: Partial<LotInput> | null;
    analysis: { impactZone?: string; repairMinUsd?: number; repairMaxUsd?: number; damagedParts?: { part?: string }[] } | null;
    expert: { repairMinUsd?: number; repairMaxUsd?: number; reviewedAt?: string } | null;
    actualRepair: { usd?: number; at?: string } | null;
  };
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

function toSource(r: SourceRow): SimilarSource {
  const { lot, analysis, expert, actualRepair } = r.body;
  const names = (analysis?.damagedParts ?? []).map((p) => (typeof p?.part === "string" ? p.part : "")).filter(Boolean);
  const actual = num(actualRepair?.usd);
  return {
    id: r.id,
    make: String(lot?.make ?? ""),
    model: String(lot?.model ?? ""),
    year: num(lot?.year),
    primaryDamage: String(lot?.primaryDamage ?? ""),
    impactZone: String(analysis?.impactZone ?? ""),
    partKeys: partKeys(names),
    partNames: names.slice(0, 6),
    estimateMinUsd: num(analysis?.repairMinUsd),
    estimateMaxUsd: num(analysis?.repairMaxUsd),
    actualUsd: actual > 0 ? actual : null,
    expertMinUsd: num(expert?.repairMinUsd),
    expertMaxUsd: num(expert?.repairMaxUsd),
    factAt: (actual > 0 ? actualRepair?.at : expert?.reviewedAt) || r.created_at.toISOString(),
  };
}

export async function similarSources(companyId: string, make: string, excludeId: string | null): Promise<SimilarSource[]> {
  if (!make.trim()) return [];
  const rows = await query<SourceRow>(
    `select r.id, r.created_at,
            jsonb_build_object('lot', r.body->'lot', 'expert', r.body->'expert', 'actualRepair', r.body->'actualRepair',
              'analysis', jsonb_build_object('impactZone', r.body->'analysis'->'impactZone', 'repairMinUsd', r.body->'analysis'->'repairMinUsd',
                'repairMaxUsd', r.body->'analysis'->'repairMaxUsd', 'damagedParts', r.body->'analysis'->'damagedParts')) as body
       from reports r
      where r.company_id = $1 and lower(trim(r.body->'lot'->>'make')) = lower(trim($2)) and r.body->>'status' is null
        and coalesce((r.body->>'demo')::boolean, false) = false and ($3::text is null or r.id <> $3)
        and (coalesce((r.body->'actualRepair'->>'usd')::numeric, 0) > 0 or coalesce((r.body->'expert'->>'repairMaxUsd')::numeric, 0) > 0)
      order by r.created_at desc limit 400`,
    [companyId, make, excludeId],
  );
  return rows.map(toSource);
}

export async function similarCases(companyId: string, target: SimilarTarget, excludeId: string | null): Promise<SimilarCase[]> {
  return matchSimilar(target, await similarSources(companyId, target.make, excludeId));
}

export async function similarForPrompt(companyId: string, lot: LotInput): Promise<string | null> {
  const target: SimilarTarget = { make: lot.make, model: lot.model, year: lot.year, primaryDamage: lot.primaryDamage, impactZone: "", parts: [] };
  if (!/^[\p{L}\p{N} .&/-]{1,40}$/u.test(lot.make.trim())) return null;
  const cases = matchSimilar(target, await similarSources(companyId, lot.make, null), { limit: SIMILAR_PROMPT_LIMIT, needParts: false });
  return cases.length >= SIMILAR_MIN ? similarPromptBlock(cases) : null;
}
