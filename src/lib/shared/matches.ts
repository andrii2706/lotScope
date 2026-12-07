import { splitCar } from "./clients.ts";
import { canonicalMake, canonicalModel } from "./cars.ts";
import { NO_FILTERS } from "./search.ts";
import type { ActiveLot, DriveType, SearchFilters } from "@/types/auction";
import type { FuelType } from "@/types/report";
import type { ClientWish } from "@/types/clients";

const FUELS: FuelType[] = ["petrol", "diesel", "hybrid", "electric"];
const DRIVES: DriveType[] = ["fwd", "rwd", "awd"];

export function wishFilters(wish: ClientWish): SearchFilters | null {
  const { make, model } = splitCar(wish.cars);
  if (!make) return null;
  return {
    ...NO_FILTERS,
    make: canonicalMake(make),
    model: canonicalModel(make, model),
    yearFrom: wish.yearFrom,
    yearTo: wish.yearTo,
    maxMiles: wish.maxMileageKm ? Math.round(wish.maxMileageKm / 1.609344) : 0,
    excludeFlood: true,
    fuels: FUELS.filter((f) => f === wish.fuel),
    drives: DRIVES.filter((d) => d === wish.drive),
    gears: wish.transmission === "auto" || wish.transmission === "manual" ? [wish.transmission] : [],
  };
}

export const lotKey = (lot: Pick<ActiveLot, "auction" | "lotNumber">) => `${lot.auction}:${lot.lotNumber}`;
