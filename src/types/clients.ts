export type LostReason = "price" | "elsewhere" | "changed" | "no_lots" | "outbid" | "no_answer" | "other";

export type ClientOutcome =
  | { kind: "bought"; car: string; reportId: string | null; priceUsd: number; at: string; note: string }
  | { kind: "lost"; reason: LostReason; note: string; at: string };

export type ClientStatus = "new" | "searching" | "options" | "bidding" | "bought" | "delivered" | "lost";

export type ClientEventKind = "call" | "missed" | "telegram" | "viber" | "whatsapp" | "instagram" | "sms" | "email" | "meeting" | "note" | "status" | "portal";

export type ContactChannel = "phone" | "viber" | "telegram" | "whatsapp" | "instagram" | "sms" | "email";

export interface ClientWish {
  cars: string;
  yearFrom: number;
  yearTo: number;
  budgetUsd: number;
  fuel: string;
  transmission: string;
  drive: string;
  maxMileageKm: number;
  damage: string;
  deadline: string;
  note: string;
}

export interface ClientSummary {
  id: string;
  name: string;
  phone: string;
  email: string;
  messenger: string;
  instagram: string;
  source: string;
  status: ClientStatus;
  wish: ClientWish;
  note: string;
  ownerId: string | null;
  ownerName: string | null;
  createdAt: string;
  updatedAt: string;
  statusAt: string;
  reports: number;
  nextStep: string;
  nextAt: string | null;
  lastContactAt: string | null;
  lastAttemptAt: string | null;
  lastContactKind: ClientEventKind | null;
  channel: ContactChannel | "";
  outcome: ClientOutcome | null;
}

export interface ClientFileMeta {
  id: string;
  name: string;
  mediaType: string;
  url: string;
}

export interface ClientEvent {
  id: string;
  kind: ClientEventKind;
  body: string;
  happenedAt: string;
  nextStep: string;
  nextAt: string | null;
  nextDone: boolean;
  author: string;
  userId: string | null;
  files: ClientFileMeta[];
}

export interface ClientReportLink {
  id: string;
  title: string;
  createdAt: string;
  author: string | null;
}

export interface ClientOwnerOption {
  id: string;
  name: string;
}

export interface ClientDetail {
  client: ClientSummary;
  events: ClientEvent[];
  reports: ClientReportLink[];
  owners: ClientOwnerOption[];
  canAssign: boolean;
}

export interface ClientsResponse {
  clients: ClientSummary[];
  owners: ClientOwnerOption[];
  canAssign: boolean;
}

export interface ClientInput {
  name: string;
  phone: string;
  email: string;
  messenger: string;
  instagram: string;
  source: string;
  channel?: ContactChannel | "";
  note: string;
  wish: ClientWish;
  ownerId?: string;
}
