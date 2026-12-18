export type BillingProvider = "wayforpay" | "liqpay" | "stripe" | "invoice";
export type CardProvider = Exclude<BillingProvider, "invoice">;
export type BillingPeriod = "month" | "year";
export type SubscriptionMode = "contract" | "plan" | "cars" | "none";
export type OrderKind = "plan" | "pack" | "guest" | "cars";
export type OrderStatus = "pending" | "paid" | "failed" | "cancelled";

export interface BillingPlan {
  id: string;
  name: string;
  usd: number;
  pln: number;
  analyses: number;
  note: string;
  enabled: boolean;
}

export interface BillingPack {
  id: string;
  analyses: number;
  usd: number;
  pln: number;
}

export interface GuestSettings {
  freePerUser: number;
  dailyCap: number;
  fullReportUsd: number;
  fullReportPln: number;
}

export interface SellerDetails {
  name: string;
  code: string;
  iban: string;
  bank: string;
  address: string;
  note: string;
}

export interface PerCarSettings {
  usd: number;
  pln: number;
  dueDays: number;
}

export interface ReferralTerms {
  discountPct: number;
  bonusMonths: number;
  partnerPct: number;
  months: number;
  partnerDiscount: boolean;
}

export interface BillingConfig {
  plans: BillingPlan[];
  packs: BillingPack[];
  yearlyDiscountPct: number;
  providers: Record<BillingProvider, boolean>;
  seller: SellerDetails;
  guest: GuestSettings;
  perCar: PerCarSettings;
  referral: ReferralTerms;
}

export interface PaidAmount {
  amount: number;
  currency: string;
}

export interface Subscription {
  mode: SubscriptionMode;
  planId: string;
  seats: number;
  period: BillingPeriod;
  anchor: string | null;
  until: string | null;
  paid: PaidAmount | null;
  cap: number;
}

export interface BillingUsage {
  allowance: number;
  used: number;
  left: number;
  pack: number;
  cycleStart: string;
  cycleEnd: string;
}

export type BlockReason = "expired" | "none" | "empty" | "unpaid";

export interface CarBillItem {
  clientId: string;
  client: string;
  car: string;
  owner: string;
  at: string;
}

export interface CarBill {
  id: string;
  month: string;
  cars: number;
  unit: number;
  amount: number;
  currency: string;
  items: CarBillItem[];
  dueAt: string;
  paidAt: string | null;
  late: boolean;
  companyName?: string;
}

export interface CarsStatus {
  unit: number;
  currency: string;
  month: string;
  count: number;
  overdue: boolean;
  due: { month: string; dueAt: string; amount: number } | null;
}

export interface BillingStatus {
  mode: SubscriptionMode;
  planName: string;
  seats: number;
  period: BillingPeriod;
  until: string | null;
  active: boolean;
  expiring: boolean;
  blocked: BlockReason | null;
  usage: BillingUsage | null;
  managers: number;
  cars: CarsStatus | null;
}

export interface PlanItem {
  planId: string;
  name: string;
  seats: number;
  period: BillingPeriod;
  baseAmount: number;
  baseCurrency: string;
  credit: number;
  from: string;
  discount?: number;
}

export interface CarsItem {
  billId: string;
  month: string;
}

export interface PackItem {
  packId: string;
  analyses: number;
}

export interface GuestItem {
  guestReportId: string;
  chatId: string;
}

export interface Buyer {
  name: string;
  code: string;
}

export interface BillingOrder {
  id: string;
  number: string;
  kind: OrderKind;
  title: string;
  amount: number;
  currency: string;
  provider: BillingProvider;
  status: OrderStatus;
  error: string;
  createdAt: string;
  paidAt: string | null;
  companyName?: string;
}

export interface ProviderOption {
  id: BillingProvider;
  currency: string;
}

export interface BillingPageData {
  status: BillingStatus;
  plans: BillingPlan[];
  packs: BillingPack[];
  yearlyDiscountPct: number;
  currency: "USD" | "PLN";
  providers: ProviderOption[];
  orders: BillingOrder[];
  buyer: Buyer;
  activeManagers: number;
  bills: CarBill[];
  referral: ReferralCard | null;
  discount: ReferralDiscount | null;
}

export interface ReferralCard {
  code: string;
  discountPct: number;
  bonusMonths: number;
  referred: number;
  paying: number;
  months: number;
}

export interface ReferralDiscount {
  pct: number;
  from: string;
}

export interface CheckoutResult {
  orderId: string;
  url: string;
}

export interface AdminBillingData {
  config: BillingConfig;
  configured: Record<BillingProvider, boolean>;
  orders: BillingOrder[];
}

export interface CompanyBilling {
  subscription: Subscription;
  status: BillingStatus;
  plans: BillingPlan[];
  credits: { delta: number; reason: string; note: string; createdAt: string }[];
  bills: CarBill[];
}

export interface InvoiceView {
  number: string;
  createdAt: string;
  title: string;
  amount: number;
  currency: string;
  status: OrderStatus;
  seller: SellerDetails;
  buyer: Buyer;
  company: string;
  validDays: number;
}
