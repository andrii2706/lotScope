import Anthropic from "@anthropic-ai/sdk";
import { requireUser } from "@/lib/server/auth";
import { fail } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import { AnalysisError } from "@/lib/server/analysis";
import { parseReadInput, readPhotos } from "@/lib/server/photoRead";
import type { PhotoReadResponse } from "@/types/report";

export const maxDuration = 60;

async function handlePOST(request: Request) {
  const user = await requireUser("analyze");
  if (user instanceof Response) return user;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, "Не вдалося прочитати запит.");
  }
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ configured: false, reading: null } satisfies PhotoReadResponse);
  try {
    const reading = await readPhotos(parseReadInput(body));
    return Response.json({ configured: true, reading } satisfies PhotoReadResponse);
  } catch (error) {
    if (error instanceof AnalysisError) return fail(error.status, error.message, error.detail);
    if (error instanceof Anthropic.APIError) return fail(error.status === 429 ? 429 : 503, "Не вдалося прочитати фото. Впишіть пробіг і VIN вручну.", `Anthropic API ${error.status}: ${error.message}`);
    throw error;
  }
}

export const POST = route(handlePOST);
