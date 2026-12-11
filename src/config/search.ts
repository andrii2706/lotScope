import { L } from "@/lib/shared/i18n";
import { NO_FILTERS } from "@/lib/shared/search";
import type { AirbagsOption, DriveType, FacetKey, GearType, KeysOption, LotSort, SaleFormat, SearchFilters, StartCode, TitleGroup, VehicleKind } from "@/types/auction";
import type { FuelType } from "@/types/report";

export const DEFAULT_SEARCH_FILTERS: SearchFilters = { ...NO_FILTERS, excludeFlood: true };

export const SEARCH_VIEW_KEY = "lotscope.searchView";
export const SEARCH_UNIT_KEY = "lotscope.searchUnit";
export const FACET_PREVIEW = 5;
export const PER_PAGE = 50;
export const MAX_RESULTS = 60;
export const MAX_PAGE_REQUESTS = 5;
export const SEARCH_TIMEOUT_MS = 35_000;

export const SORT_LABEL: Record<LotSort, string> = L({
  date: "Спершу найближчі торги",
  bid: "Спершу дешевші",
  year: "Спершу новіші",
  miles: "Спершу з меншим пробігом",
});

export const SECTION_LABEL: Record<FacetKey | "miles" | "acv", string> = L({
  kind: "Тип авто",
  year: "Рік",
  make: "Марка",
  model: "Модель",
  series: "Серія / комплектація",
  miles: "Пробіг",
  damage: "Основне пошкодження",
  loss: "Тип збитку",
  start: "Запуск (Start code)",
  keys: "Ключі",
  airbags: "Подушки безпеки",
  title: "Документ продажу",
  titleState: "Штат документа",
  format: "Формат торгів",
  date: "Дата торгів",
  state: "Майданчик / штат",
  fuel: "Пальне",
  drive: "Привід",
  gear: "Коробка",
  cylinders: "Циліндри",
  body: "Кузов",
  color: "Колір",
  acv: "ACV (ринкова вартість)",
});

export const KIND_LABEL: Record<VehicleKind, string> = L({
  car: "Легкові",
  suv: "Позашляховики й кросовери",
  pickup: "Пікапи",
  van: "Мінівени й фургони",
  truck: "Вантажні й спецтехніка",
  moto: "Мото",
  other: "Інше",
});

export const START_LABEL: Record<Exclude<StartCode, "unknown">, string> = {
  run_drive: "Run & Drive",
  starts: "Starts",
  stationary: "Stationary",
  esp: "Engine Start Program",
};

export const TITLE_LABEL: Record<TitleGroup, string> = {
  clean: "Clean",
  salvage: "Salvage",
  rebuilt: "Rebuilt",
  repairable: "Repairable",
  parts: "Non-Repairable / Parts",
  billofsale: "Bill of Sale",
};

export const FORMAT_LABEL: Record<SaleFormat, string> = { live: "Live", timed: "Timed", buynow: "Buy Now" };

export const KEYS_LABEL: Record<KeysOption, string> = L({ yes: "Є", no: "Немає" });

export const AIRBAGS_LABEL: Record<AirbagsOption, string> = L({ intact: "Цілі", deployed: "Спрацювали" });

export const DATE_LABEL: Record<string, string> = L({ "1": "Сьогодні", "3": "3 дні", "7": "Тиждень", "14": "2 тижні", "0": "Усі" });

export const FUEL_LABEL: Record<FuelType, string> = L({ petrol: "Бензин", diesel: "Дизель", hybrid: "Гібрид", electric: "Електро" });

export const DRIVE_LABEL: Record<DriveType, string> = L({ fwd: "Передній", rwd: "Задній", awd: "Повний" });

export const GEAR_LABEL: Record<GearType, string> = L({ auto: "Автомат", manual: "Механіка" });

export const SECTION_ORDER: (FacetKey | "miles" | "acv")[] = [
  "kind",
  "year",
  "make",
  "model",
  "series",
  "miles",
  "damage",
  "loss",
  "start",
  "keys",
  "airbags",
  "title",
  "titleState",
  "format",
  "date",
  "state",
  "fuel",
  "drive",
  "gear",
  "cylinders",
  "body",
  "color",
  "acv",
];

export const OPEN_SECTIONS: (FacetKey | "miles" | "acv")[] = ["make", "model", "damage", "start", "title"];

export type QuickId = "buynow" | "run_drive" | "clean" | "keys" | "fresh" | "today";

export const QUICK_LABEL: Record<QuickId, string> = L({
  buynow: "Buy Now",
  run_drive: "Run & Drive",
  clean: "Clear title",
  keys: "Ключі є",
  fresh: "Нові за 24 год",
  today: "Торги сьогодні",
});
