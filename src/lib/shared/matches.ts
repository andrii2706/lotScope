import { splitCar } from "./clients.ts";
import type { ActiveLot, DriveType, SearchFilters } from "@/types/auction";
import type { FuelType } from "@/types/report";

const FUELS: FuelType[] = ["petrol", "diesel", "hybrid", "electric"];
const DRIVES: DriveType[] = ["fwd", "rwd", "awd"];
import type { ClientWish } from "@/types/clients";

export function wishFilters(wish: ClientWish): SearchFilters | null {
  const { make, model } = splitCar(wish.cars);
  if (!make) return null;
  return {
    make,
    model,
    yearFrom: wish.yearFrom,
    yearTo: wish.yearTo,
    minMiles: 0,
    maxMiles: wish.maxMileageKm ? Math.round(wish.maxMileageKm / 1.609344) : 0,
    maxBidUsd: 0,
    auction: "all",
    damages: [],
    excludeDamages: [],
    excludeFlood: true,
    excludeDeployed: false,
    runDriveOnly: false,
    titles: [],
    withinDays: 0,
    location: "",
    buyNowOnly: false,
    fuels: FUELS.filter((f) => f === wish.fuel),
    drives: DRIVES.filter((d) => d === wish.drive),
    transmission: wish.transmission === "auto" || wish.transmission === "manual" ? wish.transmission : "",
    keysOnly: false,
    sort: "date",
  };
}

export const lotKey = (lot: Pick<ActiveLot, "auction" | "lotNumber">) => `${lot.auction}:${lot.lotNumber}`;
