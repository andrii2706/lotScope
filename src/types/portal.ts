import type { ClientStatus } from "@/types/clients";
import type { AuctionName } from "@/types/auction";

export type JourneyStep = "paid" | "to_port" | "ocean" | "port" | "customs" | "repair" | "ready" | "delivered";

export type OfferDecision = "approved" | "declined";

export interface JourneyEntry {
  id: string;
  step: JourneyStep;
  at: string;
  note: string;
  photo: string | null;
  author: string | null;
}

export interface PortalOffer {
  reportId: string;
  bidUsd: number;
  decision: OfferDecision | null;
  decidedBidUsd: number | null;
  decidedAt: string | null;
}

export interface PortalState {
  enabled: boolean;
  token: string | null;
  views: number;
  viewedAt: string | null;
  showReports: boolean;
  telegramLinked: boolean;
  botReady: boolean;
  offers: PortalOffer[];
  journey: JourneyEntry[];
  car: string;
  hidden: Record<string, "pending" | "approval">;
}

export interface PublicOffer {
  id: string;
  title: string;
  auction: AuctionName | "";
  damage: string;
  cover: string | null;
  totalMinUsd: number;
  totalMaxUsd: number;
  bidUsd: number;
  decision: OfferDecision | null;
  decidedBidUsd: number | null;
  decidedAt: string | null;
  reportUrl: string;
  demo: boolean;
}

export interface PublicPortal {
  company: { name: string; contact: string; logo: string; accent: string; market: "ua" | "pl"; poweredBy: boolean; refCode: string };
  client: { firstName: string; status: ClientStatus; email: string };
  manager: string;
  car: string;
  journey: JourneyEntry[];
  offers: PublicOffer[];
  money: { currency: "USD" | "PLN"; rate: number };
  telegram: { available: boolean; linked: boolean };
}
