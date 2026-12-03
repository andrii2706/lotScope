import { requireUser } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { fail } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { ANALYSIS_MODEL, AnalysisError, parseAnalysisInput, runAnalysis } from "@/lib/server/analysis";
import type { AnalyzeRequest } from "@/types/report";

export const maxDuration = 180;

async function handleGET() {
  return Response.json({ configured: Boolean(process.env.ANTHROPIC_API_KEY), model: ANALYSIS_MODEL });
}

async function handlePOST(request: Request) {
  const user = await requireUser("analyze");
  if (user instanceof Response) return user;
  let body: Partial<AnalyzeRequest> | null;
  try {
    body = await request.json();
  } catch {
    return fail(400, "Не вдалося прочитати запит.");
  }
  try {
    const input = parseAnalysisInput(body);
    const result = await runAnalysis(input, { companyId: user.companyId, market: user.market });
    await audit(user, "analyze", `${input.lot.year} ${input.lot.make} ${input.lot.model}`, result.demo ? "демо" : "");
    return Response.json(result);
  } catch (error) {
    if (error instanceof AnalysisError) return fail(error.status, error.message, error.detail);
    throw error;
  }
}

export const GET = route(handleGET);
export const POST = route(handlePOST);
