import { query } from "./db.ts";
import { describeDbError } from "./dberror.ts";
import { refCodeCandidate, refCodeFrom } from "../shared/refCode.ts";

const MAX_ATTEMPTS = 50;

export async function ensureRefCode(companyId: string, name: string): Promise<string> {
  const base = refCodeFrom(name);
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const code = refCodeCandidate(base, attempt);
    try {
      const set = await query<{ ref_code: string }>(
        `update companies set ref_code = $2
          where id = $1 and ref_code is null and not exists (select 1 from companies o where o.ref_code = $2)
          returning ref_code`,
        [companyId, code],
      );
      if (set[0]) return set[0].ref_code;
    } catch (e) {
      if (describeDbError(e)?.kind !== "conflict") throw e;
    }
    const current = await query<{ ref_code: string | null }>("select ref_code from companies where id = $1", [companyId]);
    if (!current[0]) return "";
    if (current[0].ref_code) return current[0].ref_code;
  }
  return "";
}

export async function refCodeTaken(code: string, exceptCompanyId: string): Promise<boolean> {
  const rows = await query("select 1 from companies where ref_code = $1 and id <> $2", [code, exceptCompanyId]);
  return rows.length > 0;
}
