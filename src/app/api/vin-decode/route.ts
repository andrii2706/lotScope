import { requireUser } from "@/lib/server/auth";
import { ProviderError, auctionConfigured, callProvider } from "@/lib/server/provider";
import { fail, readJson } from "@/lib/server/http";
import { mapVinDecoding } from "@/lib/shared/vinDecode";
import { decodeVinVpic } from "@/lib/server/vpic";
import { route } from "@/lib/server/route";
import type { VinDecoded } from "@/types/auction";

async function handleGET() {
  return Response.json({ configured: true });
}

async function fromProvider(vin: string): Promise<VinDecoded | null> {
  if (!auctionConfigured()) return null;
  try {
    return mapVinDecoding(await callProvider("/api/v2/vin-decoding", { vin }));
  } catch (error) {
    console.error("[vin-decode] provider", error instanceof ProviderError ? error.detail : error);
    return null;
  }
}

async function handlePOST(request: Request) {
  const user = await requireUser("analyze");
  if (user instanceof Response) return user;
  const body = await readJson<{ vin?: unknown }>(request);
  const vin = typeof body?.vin === "string" ? body.vin.trim().toUpperCase() : "";
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return fail(400, "VIN має містити 17 символів без літер I, O, Q.");
  const provider = await fromProvider(vin);
  const vpic = provider && provider.engineCc && provider.plantCountry ? null : await decodeVinVpic(vin);
  const decoded = provider
    ? { ...provider, engineCc: provider.engineCc || vpic?.engineCc || 0, fuel: provider.fuel ?? vpic?.fuel, plantCountry: provider.plantCountry || vpic?.plantCountry || "", plantCity: provider.plantCity || vpic?.plantCity || "" }
    : vpic;
  if (!decoded) return fail(404, "Не вдалося розшифрувати цей VIN. Заповніть дані вручну.");
  return Response.json({ decoded });
}

export const GET = route(handleGET);
export const POST = route(handlePOST);
