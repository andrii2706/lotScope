import { splitCar } from "./clients.ts";
import type { ActiveLot, SearchFilters } from "@/types/auction";
import type { ClientWish } from "@/types/clients";

export function wishFilters(wish: ClientWish): SearchFilters | null {
  const { make, model } = splitCar(wish.cars);
  if (!make) return null;
  return {
    make,
    model,
    yearFrom: wish.yearFrom,
    yearTo: wish.yearTo,
    maxMiles: wish.maxMileageKm ? Math.round(wish.maxMileageKm / 1.609344) : 0,
    maxBidUsd: 0,
    auction: "all",
    damages: [],
    excludeFlood: true,
    excludeDeployed: false,
    runDriveOnly: false,
  };
}

export const lotKey = (lot: Pick<ActiveLot, "auction" | "lotNumber">) => `${lot.auction}:${lot.lotNumber}`;
