import { requireUser } from "@/lib/server/auth";
import { route } from "@/lib/server/route";
import { carMakes } from "@/lib/server/vpic";
import type { CarListResponse } from "@/types/cars";

async function handleGET() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const list = await carMakes();
  return Response.json({ list } satisfies CarListResponse, { headers: { "cache-control": "private, max-age=3600" } });
}

export const GET = route(handleGET);
