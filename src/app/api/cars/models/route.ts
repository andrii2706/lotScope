import { requireUser } from "@/lib/server/auth";
import { route } from "@/lib/server/route";
import { carModels } from "@/lib/server/vpic";
import { yearsBetween } from "@/lib/shared/vpic";
import type { CarListResponse } from "@/types/cars";

async function handleGET(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const url = new URL(request.url);
  const make = (url.searchParams.get("make") ?? "").trim().slice(0, 40);
  if (!make) return Response.json({ list: [] } satisfies CarListResponse);
  const years = yearsBetween(Number(url.searchParams.get("from")) || 0, Number(url.searchParams.get("to")) || 0);
  const list = await carModels(make, years);
  return Response.json({ list } satisfies CarListResponse, { headers: { "cache-control": "private, max-age=3600" } });
}

export const GET = route(handleGET);
