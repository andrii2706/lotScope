import { regionOf } from "./auctions.ts";
import { localeOf, t } from "./i18n.ts";
import { NOT_ACTUAL_MILES } from "./lotText.ts";
import { cleanVin } from "./vin.ts";
import type { Analysis, LotInput, MileageLotPatch, MileageUnit, OdometerReading, PhotoReading } from "@/types/report";

const KM_PER_MI = 1.609344;
const MAX_READING = 1_999_999;
const MIN_GAP_MI = 500;
const GAP_SHARE = 0.1;

export type OdometerStatus = "none" | "listing_only" | "photo_only" | "match" | "conflict";

export interface OdometerCompare {
  status: OdometerStatus;
  listingMi: number;
  photoMi: number;
}

export function defaultUnit(auction: LotInput["auction"] | undefined): MileageUnit {
  const region = regionOf(auction);
  return region === "us" || region === "ae" ? "mi" : "km";
}

export function parseOdometer(raw: string, fallback: MileageUnit): { value: number; unit: MileageUnit } | null {
  const text = (raw ?? "").trim();
  if (!text) return null;
  const match = text.match(/\d{1,3}(?:[ ,.  ']\d{3})+|\d{1,7}/);
  if (!match) return null;
  const value = Number(match[0].replace(/\D/g, ""));
  if (!Number.isFinite(value) || value < 1 || value > MAX_READING) return null;
  const unit: MileageUnit = /(km|км|kilomet|кілометр|километр)/i.test(text) ? "km" : /(\bmi\b|mile|мил|миль)/i.test(text) ? "mi" : fallback;
  return { value, unit };
}

export function toMiles(value: number, unit: MileageUnit): number {
  return unit === "km" ? value / KM_PER_MI : value;
}

export function convertMileage(value: number, from: MileageUnit, to: MileageUnit): number {
  if (from === to) return value;
  return Math.round(to === "km" ? value * KM_PER_MI : value / KM_PER_MI);
}

export function listingMileageEmpty(lot: Pick<LotInput, "mileage" | "mileageExempt">): boolean {
  return !lot.mileageExempt && (!lot.mileage || lot.mileage <= NOT_ACTUAL_MILES);
}

export function compareOdometer(lot: Pick<LotInput, "mileage" | "mileageUnit" | "mileageExempt">, photo: { value: number; unit: MileageUnit } | null): OdometerCompare {
  const listingMi = !lot.mileageExempt && lot.mileage > NOT_ACTUAL_MILES ? toMiles(lot.mileage, lot.mileageUnit) : 0;
  const photoMi = photo ? toMiles(photo.value, photo.unit) : 0;
  if (!listingMi && !photoMi) return { status: "none", listingMi, photoMi };
  if (!photoMi) return { status: "listing_only", listingMi, photoMi };
  if (!listingMi) return { status: "photo_only", listingMi, photoMi };
  const gap = Math.abs(listingMi - photoMi);
  const conflict = gap > MIN_GAP_MI && gap > GAP_SHARE * Math.max(listingMi, photoMi);
  return { status: conflict ? "conflict" : "match", listingMi, photoMi };
}

export function readingText(value: number, unit: MileageUnit): string {
  return `${Math.round(value).toLocaleString(localeOf())} ${unit === "km" ? t("км") : "mi"}`;
}

export function odometerFlags(lot: LotInput, odometerOnPhoto: string): string[] {
  if (lot.mileageSource === "photo") {
    if (!lot.mileageListed) return [];
    const listed = { mileage: lot.mileageListed, mileageUnit: lot.mileageListedUnit ?? "mi", mileageExempt: false } as const;
    if (compareOdometer(listed, { value: lot.mileage, unit: lot.mileageUnit }).status !== "conflict") return [];
    return [
      t("Пробіг в оголошенні {v0}, а на фото панелі приладів {v1}. Можлива помилка в оголошенні або скручений пробіг: звірте перед ставкою.", {
        v0: readingText(listed.mileage, listed.mileageUnit),
        v1: readingText(lot.mileage, lot.mileageUnit),
      }),
    ];
  }
  const photo = parseOdometer(odometerOnPhoto, lot.mileageUnit || defaultUnit(lot.auction));
  const result = compareOdometer(lot, photo);
  if (result.status !== "conflict" || !photo) return [];
  return [
    t("Пробіг в оголошенні {v0}, а на фото панелі приладів {v1}. Можлива помилка в оголошенні або скручений пробіг: звірте перед ставкою.", {
      v0: readingText(lot.mileage, lot.mileageUnit),
      v1: readingText(photo.value, photo.unit),
    }),
  ];
}

export function mileagePatch(lot: LotInput, odometerOnPhoto: string, photo = 0): MileageLotPatch | null {
  if (!listingMileageEmpty(lot)) return null;
  const reading = parseOdometer(odometerOnPhoto, lot.mileageUnit || defaultUnit(lot.auction));
  if (!reading) return null;
  return { mileage: reading.value, mileageUnit: reading.unit, mileageSource: "photo", ...(photo > 0 ? { mileagePhoto: photo } : {}) };
}

export function readingFromModel(raw: { odometer?: unknown; odometerPhoto?: unknown }, photos: number, fallback: MileageUnit): OdometerReading | null {
  const parsed = parseOdometer(typeof raw.odometer === "string" ? raw.odometer : "", fallback);
  if (!parsed) return null;
  const photo = typeof raw.odometerPhoto === "number" && Number.isInteger(raw.odometerPhoto) && raw.odometerPhoto >= 1 && raw.odometerPhoto <= photos ? raw.odometerPhoto : 0;
  return { ...parsed, photo };
}

export function vinFromModel(raw: { vin?: unknown; vinPhoto?: unknown }, photos: number): { value: string; photo: number } | null {
  const value = cleanVin(typeof raw.vin === "string" ? raw.vin : "");
  if (value.length !== 17 || /[IOQ]/.test(value)) return null;
  const photo = typeof raw.vinPhoto === "number" && Number.isInteger(raw.vinPhoto) && raw.vinPhoto >= 1 && raw.vinPhoto <= photos ? raw.vinPhoto : 0;
  return { value, photo };
}

export interface ReadingResult {
  patch: Partial<LotInput>;
  mileageConflict: OdometerReading | null;
  vinConflict: { value: string; photo: number } | null;
}

export function applyReading(lot: LotInput, reading: PhotoReading): ReadingResult {
  const patch: Partial<LotInput> = {};
  let mileageConflict: OdometerReading | null = null;
  let vinConflict: { value: string; photo: number } | null = null;
  const odo = reading.odometer;
  if (odo) {
    if (listingMileageEmpty(lot) || lot.mileageSource === "photo") {
      if (lot.mileage !== odo.value || lot.mileageUnit !== odo.unit || lot.mileagePhoto !== odo.photo) {
        Object.assign(patch, { mileage: odo.value, mileageUnit: odo.unit, mileageSource: "photo", mileagePhoto: odo.photo || undefined, mileageExempt: undefined });
      }
    } else if (compareOdometer(lot, odo).status === "conflict") {
      mileageConflict = odo;
    }
  }
  const vin = reading.vin;
  if (vin) {
    const current = cleanVin(lot.vin);
    if (!current || lot.vinSource === "photo") {
      if (current !== vin.value || lot.vinPhoto !== vin.photo) Object.assign(patch, { vin: vin.value, vinSource: "photo", vinPhoto: vin.photo || undefined });
    } else if (current !== vin.value) {
      vinConflict = vin;
    }
  }
  return { patch, mileageConflict, vinConflict };
}

export function takePhotoMileage(lot: LotInput, odo: OdometerReading): Partial<LotInput> {
  return {
    mileage: odo.value,
    mileageUnit: odo.unit,
    mileageSource: "photo",
    mileagePhoto: odo.photo || undefined,
    mileageListed: lot.mileage > NOT_ACTUAL_MILES ? lot.mileage : undefined,
    mileageListedUnit: lot.mileage > NOT_ACTUAL_MILES ? lot.mileageUnit : undefined,
    mileageExempt: undefined,
  };
}

export type CheckStatus = "filled" | "match" | "conflict" | "unseen";

export interface PhotoCheckRow {
  field: "mileage" | "vin";
  listing: string;
  photo: string;
  photoNo: number;
  status: CheckStatus;
}

export function photoCheckRows(lot: LotInput, analysis: Pick<Analysis, "odometerOnPhoto" | "vinOnPhoto">): PhotoCheckRow[] {
  const rows: PhotoCheckRow[] = [];
  const unit = lot.mileageUnit || defaultUnit(lot.auction);
  const fromPhoto = lot.mileageSource === "photo";
  const analysed = parseOdometer(analysis.odometerOnPhoto ?? "", unit);
  if (fromPhoto || analysed) {
    const photo = fromPhoto ? { value: lot.mileage, unit: lot.mileageUnit } : analysed!;
    const listed = fromPhoto
      ? lot.mileageListed
        ? { mileage: lot.mileageListed, mileageUnit: lot.mileageListedUnit ?? "mi" }
        : null
      : listingMileageEmpty(lot)
        ? null
        : { mileage: lot.mileage, mileageUnit: lot.mileageUnit };
    const status: CheckStatus = !listed ? "filled" : compareOdometer({ ...listed, mileageExempt: false }, photo).status === "conflict" ? "conflict" : "match";
    rows.push({
      field: "mileage",
      listing: listed ? readingText(listed.mileage, listed.mileageUnit) : lot.mileageExempt ? t("невідомий (EXEMPT)") : t("не вказано"),
      photo: readingText(photo.value, photo.unit),
      photoNo: fromPhoto ? (lot.mileagePhoto ?? 0) : 0,
      status,
    });
  }
  const photoVin = lot.vinSource === "photo" ? cleanVin(lot.vin) : cleanVin(analysis.vinOnPhoto ?? "");
  if (photoVin.length === 17) {
    const listingVin = lot.vinSource === "photo" ? "" : cleanVin(lot.vin);
    rows.push({
      field: "vin",
      listing: listingVin || t("не вказано"),
      photo: photoVin,
      photoNo: lot.vinSource === "photo" ? (lot.vinPhoto ?? 0) : 0,
      status: !listingVin ? "filled" : listingVin === photoVin ? "match" : "conflict",
    });
  }
  return rows;
}
