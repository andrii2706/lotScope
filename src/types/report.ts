import type { AuctionName, Comparables } from "@/types/auction";
import type { FullCost } from "@/types/guest";
import type { PartsSearch } from "@/types/pricing";
import type { VinHistory } from "@/types/vin";

export type FuelType = "petrol" | "diesel" | "hybrid" | "electric";

export type AirbagStatus = "not_deployed" | "deployed" | "unknown";

export type RunStatus = "run_drive" | "starts" | "no_start" | "unknown";

export type ThemeChoice = "dark" | "light" | "system";

export type HistoryMileage = "consistent" | "inconsistent" | "unknown";

export type HistoryMediaType = "application/pdf" | "image/jpeg" | "image/png" | "image/webp";

export interface LotInput {
  make: string;
  model: string;
  year: number;
  mileage: number;
  mileageUnit: "mi" | "km";
  fuel: FuelType;
  engineCc: number;
  batteryKwh: number;
  auction: AuctionName;
  lotNumber: string;
  vin: string;
  primaryDamage: string;
  secondaryDamage: string;
  airbags: AirbagStatus;
  titleType: string;
  runStatus: RunStatus;
  notes: string;
  bidUsd: number;
  marketPriceUsd: number;
  marketSource?: string;
  eur1?: boolean;
  usOrigin?: boolean;
  marketPricePln?: number;
  plantCountry?: string;
  mileageSource?: "photo";
  mileagePhoto?: number;
  mileageExempt?: boolean;
  mileageListed?: number;
  mileageListedUnit?: "mi" | "km";
  vinSource?: "photo";
  vinPhoto?: number;
}

export type MileageUnit = "mi" | "km";

export interface OdometerReading {
  value: number;
  unit: MileageUnit;
  photo: number;
}

export interface PhotoReading {
  odometer: OdometerReading | null;
  vin: { value: string; photo: number } | null;
}

export interface PhotoReadResponse {
  configured: boolean;
  reading: PhotoReading | null;
}

export type MileageLotPatch = Pick<LotInput, "mileage" | "mileageUnit" | "mileageSource"> & { mileagePhoto?: number };

export type Verdict = "buy" | "caution" | "avoid";

export type Level = "low" | "medium" | "high";

export type PartAction = "replace" | "repair" | "paint" | "inspect";

export interface DamagedPart {
  part: string;
  action: PartAction;
  severity: "minor" | "moderate" | "severe";
  confidence: Level;
  costMinUsd: number;
  costMaxUsd: number;
  note: string;
  photos?: number[];
}

export interface Scenario {
  name: string;
  description: string;
  likelihood: Level;
  repairMinUsd: number;
  repairMaxUsd: number;
}

export interface Analysis {
  summary: string;
  verdict: Verdict;
  conditionScore: number;
  impactZone: string;
  structuralRisk: Level;
  structuralRiskNote: string;
  airbagAssessment: AirbagStatus;
  airbagNote: string;
  damagedParts: DamagedPart[];
  scenarios: Scenario[];
  repairMinUsd: number;
  repairMaxUsd: number;
  redFlags: string[];
  positives: string[];
  missingViews: string[];
  inspectionChecklist: string[];
  photoNotes: { photo: number; observation: string }[];
  vinOnPhoto: string;
  odometerOnPhoto: string;
  listingConflicts: string[];
  historyProvided: boolean;
  historySummary: string;
  historyFindings: string[];
  historyMileage: HistoryMileage;
}

export interface MessageTemplate {
  id: string;
  title: string;
  body: string;
}

export interface Settings {
  market: "ua" | "pl";
  messageTemplates: MessageTemplate[];
  goalAnalyses: number;
  goalContacts: number;
  goalDeals: number;
  companyName: string;
  companyContact: string;
  logoDataUrl: string;
  accentColor: string;
  theme: ThemeChoice;
  expertName: string;
  requireApproval: boolean;
  shareAccuracy: boolean;

  eurUsd: number;
  usdUah: number;
  plnUsd: number;
  autoRates: boolean;

  auctionFeeMode: "table" | "manual";
  auctionFeePct: number;
  auctionFeeFixedUsd: number;
  inlandUsUsd: number;
  oceanUsd: number;
  portUaUsd: number;
  customsBrokerUsd: number;
  deliveryUaUsd: number;
  certificationUsd: number;
  companyFeeUsd: number;
  firstServiceUsd: number;

  caInlandUsd: number;
  caOceanUsd: number;
  caPortUsd: number;
  caDeliveryUsd: number;
  euInlandUsd: number;
  euOceanUsd: number;
  euPortUsd: number;
  euDeliveryUsd: number;
  aeInlandUsd: number;
  aeOceanUsd: number;
  aePortUsd: number;
  aeDeliveryUsd: number;

  targetSavingsPct: number;

  laborRateUsd: number;
  paintPerPanelUsd: number;
  partsDeliveryPlUsd: number;
  partsPreference: "used" | "aftermarket" | "oem";

  subsistenceMinUah: number;

  usdPln: number;
  eurPln: number;
  plClearance: "pl" | "de" | "nl";
  plPortPln: number;
  plTransportPln: number;
  plRegistrationPln: number;
  plCompanyFeePln: number;
  plFirstServicePln: number;
  plLaborPln: number;
  plPaintPln: number;
}

export interface CostOverrides {
  bidUsd?: number;
  auctionFeeUsd?: number;
  inlandUsUsd?: number;
  oceanUsd?: number;
  portUaUsd?: number;
  customsBrokerUsd?: number;
  deliveryUaUsd?: number;
  certificationUsd?: number;
  companyFeeUsd?: number;
  firstServiceUsd?: number;
  repairMinUsd?: number;
  repairMaxUsd?: number;
  marketPriceUsd?: number;
  marketPricePln?: number;
}

export interface HistoryDoc {
  name: string;
  mediaType: HistoryMediaType;
  url: string;
}

export interface StoredHistoryDoc {
  n: number;
  name: string;
  mediaType: HistoryMediaType;
}

export interface Report {
  id: string;
  createdAt: string;
  lot: LotInput;
  photos: string[];
  analysis: Analysis;
  overrides: CostOverrides;
  demo: boolean;
  model: string;
  comparables?: Comparables | null;
  historyFiles?: string[];
  historyDocs?: HistoryDoc[];
  vinHistory?: VinHistory | null;
  expert?: ExpertReview;
  partsSearch?: PartsSearch;
  authorId?: string;
  authorName?: string;
  saved?: boolean;
  clientId?: string | null;
  clientName?: string | null;
  status?: "pending" | "failed";
  error?: string;
  share?: { token: string; views: number; viewedAt: string | null } | null;
  actualRepair?: ActualRepair | null;
  boughtAt?: string | null;
  review?: ReportReview | null;
}

export type ReviewOutcome = "approved" | "corrected";

export interface ReportReview {
  status: "requested" | "approved";
  outcome: ReviewOutcome | null;
  requestedAt: string;
  requestedBy: string;
  requestedById: string;
  external: { email: string; name: string } | null;
  approvedAt: string | null;
  approvedBy: string;
}

export interface Approval {
  by: string;
  at: string;
  outcome: ReviewOutcome;
}

export interface ActualRepair {
  usd: number;
  note: string;
  at: string;
  by: string;
}

export interface ExpertPartReview {
  agree: boolean | null;
  costMinUsd: number;
  costMaxUsd: number;
  note: string;
}

export interface ExpertReview {
  expert: string;
  verdict: Verdict | "";
  repairMinUsd: number;
  repairMaxUsd: number;
  parts: ExpertPartReview[];
  missedParts: string;
  comment: string;
  lesson: string;
  lessonTag: string;
  useLesson: boolean;
  reviewedAt: string;
}

export interface Lesson {
  id: string;
  rule: string;
  tag: string;
  reportId: string;
  reportTitle: string;
  expert: string;
  createdAt: string;
  active: boolean;
}

export interface HistoryFile {
  name: string;
  mediaType: HistoryMediaType;
  data: string;
}

export interface AnalyzeRequest {
  lot: LotInput;
  images: { mediaType: "image/jpeg" | "image/png" | "image/webp"; data: string }[];
  pricing: Pick<Settings, "laborRateUsd" | "paintPerPanelUsd" | "partsPreference">;
  history?: HistoryFile[];
  vinHistory?: VinHistory | null;
}

export interface AnalyzeResponse {
  analysis: Analysis;
  demo: boolean;
  model: string;
  lotPatch?: MileageLotPatch | null;
}

export interface AnalyzeStatus {
  configured: boolean;
  model?: string;
}

export type NumericSettingKey = {
  [K in keyof Settings]: Settings[K] extends number ? K : never;
}[keyof Settings];

export interface PublicReview {
  state: "open" | "done" | "expired";
  company: { name: string; contact: string; logo: string; accent: string; market: "ua" | "pl" };
  requester: string;
  name: string;
  title: string;
  lot: LotInput;
  analysis: Pick<Analysis, "summary" | "verdict" | "conditionScore" | "impactZone" | "structuralRisk" | "structuralRiskNote" | "airbagAssessment" | "airbagNote" | "damagedParts" | "scenarios" | "repairMinUsd" | "repairMaxUsd" | "redFlags" | "missingViews">;
  repair: { minUsd: number; maxUsd: number };
  photos: string[];
  currency: "USD" | "PLN";
  rate: number;
  expert: ExpertReview | null;
  approval: Approval | null;
}

export interface PublicReport {
  company: { name: string; contact: string; logo: string; accent: string; market: "ua" | "pl"; poweredBy: boolean; refCode: string };
  title: string;
  createdAt: string;
  lot: LotInput;
  analysis: Pick<Analysis, "summary" | "verdict" | "conditionScore" | "impactZone" | "structuralRisk" | "structuralRiskNote" | "airbagAssessment" | "airbagNote" | "damagedParts" | "scenarios" | "redFlags" | "positives" | "photoNotes" | "historyProvided" | "historySummary" | "historyFindings">;
  expert: { expert: string; verdict: Verdict | null; comment: string } | null;
  approval: Approval | null;
  photos: string[];
  demo: boolean;
  cost: {
    currency: "USD" | "PLN";
    rate: number;
    groups: { title: string; subtotal: number }[];
    totalMinUsd: number;
    totalMaxUsd: number;
    marketPriceUsd: number;
    savingsUsd: number;
    savingsPct: number;
  };
  full?: FullCost;
}
