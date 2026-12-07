import type { ActiveLot } from "./auction";
import type { ClientStatus, ClientSummary } from "./clients";
import type { Goals } from "./prefs";

export interface TodayStep {
  eventId: string;
  clientId: string;
  clientName: string;
  car: string;
  status: ClientStatus;
  phone: string;
  email: string;
  messenger: string;
  nextStep: string;
  nextAt: string;
}

export interface TodayMatch {
  clientId: string;
  clientName: string;
  lot: ActiveLot;
}

export interface TodayData {
  steps: TodayStep[];
  clients: ClientSummary[];
  matches: TodayMatch[];
  goals: { goals: Goals; done: Goals } | null;
  endOfDay: string;
}
