import type { FuelType, LotInput } from "@/types/report";
import type { OutboundLink } from "@/types/ui";

export interface LotQuery {
  kind: "vin" | "lot" | "unknown";
  value: string;
  auction: AuctionName;
}

export interface SearchLink extends OutboundLink {
  group: "auction" | "history" | "web";
}

export interface PriceStats {
  count: number;
  medianUsd: number;
  p25Usd: number;
  p75Usd: number;
  minUsd: number;
  maxUsd: number;
}

export interface Comparables {
  source: string;
  query: string;
  stats: PriceStats;
}

export interface MappedLot {
  lot: Partial<LotInput>;
  photoUrls: string[];
  lastSale?: { date: string; status: string; priceUsd: number; auction: string };
}

export interface LotLookupResponse {
  configured: boolean;
  query: LotQuery;
  links: SearchLink[];
  found: boolean;
  lot?: Partial<LotInput>;
  photos?: string[];
  lastSale?: MappedLot["lastSale"];
  comparables?: Comparables | null;
  message?: string;
}

export type AuctionName = "Copart" | "IAAI" | "CopartCanada" | "CopartFinland" | "Emirates" | "Other";

export type Region = "us" | "ca" | "eu" | "ae";

export interface AuctionInfo {
  label: string;
  short: string;
  provider: string;
  region: Region;
  color: string;
}

export interface AuctionFeeBreakdown {
  total: number;
  hint: string;
}

export type TitleGroup = "clean" | "salvage" | "rebuilt" | "repairable" | "parts" | "billofsale";
export type DriveType = "fwd" | "rwd" | "awd";
export type GearType = "auto" | "manual";
export type LotSort = "date" | "bid" | "year" | "miles";
export type StartCode = "run_drive" | "starts" | "stationary" | "esp" | "unknown";
export type VehicleKind = "car" | "suv" | "pickup" | "van" | "truck" | "moto" | "other";
export type SaleFormat = "live" | "timed" | "buynow";
export type KeysOption = "yes" | "no";
export type AirbagsOption = "intact" | "deployed";

export interface SearchFilters {
  make: string;
  model: string;
  yearFrom: number;
  yearTo: number;
  auction: "all" | AuctionName;
  minMiles: number;
  maxMiles: number;
  maxBidUsd: number;
  kinds: VehicleKind[];
  years: number[];
  models: string[];
  series: string[];
  damages: string[];
  excludeDamages: string[];
  excludeFlood: boolean;
  losses: string[];
  starts: StartCode[];
  keys: KeysOption[];
  airbags: AirbagsOption[];
  titles: TitleGroup[];
  titleStates: string[];
  formats: SaleFormat[];
  withinDays: number;
  fresh: boolean;
  states: string[];
  location: string;
  fuels: FuelType[];
  drives: DriveType[];
  gears: GearType[];
  cylinders: number[];
  bodies: string[];
  colors: string[];
  acvFrom: number;
  acvTo: number;
  sort: LotSort;
}

export interface ActiveLot {
  auction: AuctionName;
  lotNumber: string;
  vin: string;
  year: number;
  make: string;
  model: string;
  series: string;
  vehicleType: string;
  primaryDamage: string;
  secondaryDamage: string;
  lossType: string;
  titleType: string;
  titleState: string;
  runStatus: string;
  startCode: StartCode;
  airbags: string;
  odometer: number;
  location: string;
  state: string;
  auctionDate: string;
  listedAt: string;
  saleFormat: Exclude<SaleFormat, "buynow"> | "";
  currentBidUsd: number;
  buyNowUsd: number;
  acvUsd: number;
  fuel: FuelType | "";
  drive: DriveType | "";
  transmission: GearType | "";
  cylinders: number;
  bodyStyle: string;
  color: string;
  keys: boolean | null;
  photo: string;
  url: string;
}

export type FacetKey =
  | "kind"
  | "year"
  | "make"
  | "model"
  | "series"
  | "damage"
  | "loss"
  | "start"
  | "keys"
  | "airbags"
  | "title"
  | "titleState"
  | "format"
  | "date"
  | "state"
  | "fuel"
  | "drive"
  | "gear"
  | "cylinders"
  | "body"
  | "color";

export interface FacetOption {
  value: string;
  label: string;
  count: number;
}

export interface LotFacets {
  options: Record<FacetKey, FacetOption[]>;
  unknown: Partial<Record<FacetKey, number>>;
  miles: boolean;
  acv: boolean;
  listed: boolean;
  fresh: number;
}

export interface ProviderSearchPage {
  lots: ActiveLot[];
  pagination: {
    page: number;
    totalPages: number;
    total: number;
  };
  received: number;
  sampleKeys: string;
}

export interface SearchResponse {
  configured: boolean;
  lots: ActiveLot[];
  total: number;
  comparables: PriceStats | null;
  links: OutboundLink[];
  message?: string;
  page?: number;
  totalPages?: number;
  providerTotal?: number;
  loose?: boolean;
}

export interface VinDecoded {
  make: string;
  model: string;
  year: number;
  engineCc: number;
  fuel?: FuelType;
  plantCountry: string;
  plantCity: string;
  bodyClass: string;
  driveType: string;
}
