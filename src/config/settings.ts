import { Crosshair, Globe, Landmark, MessageSquareText, Palette, Target, Truck, Wrench, ShieldCheck, Store } from "lucide-react";
import type { NumericSettingKey } from "@/types/report";
import { L } from "@/lib/shared/i18n";

export const SETTINGS_SECTIONS = L([
  { id: "market", label: "Ринок і мова", icon: Globe },
  { id: "brand", label: "Бренд у звіті", icon: Palette },
  { id: "logistics", label: "Логістика та послуги", icon: Truck },
  { id: "repair", label: "Ремонт", icon: Wrench },
  { id: "shops", label: "СТО-партнери", icon: Store },
  { id: "customs", label: "Курси та розмитнення", icon: Landmark },
  { id: "approval", label: "Погодження експертом", icon: ShieldCheck },
  { id: "benchmark", label: "Дані точності", icon: Crosshair },
  { id: "templates", label: "Шаблони повідомлень", icon: MessageSquareText },
  { id: "goals", label: "Цілі на місяць", icon: Target },
]);

export const REGION_ROWS: { label: string; keys: NumericSettingKey[] }[] = L([
  { label: "Канада", keys: ["caInlandUsd", "caOceanUsd", "caPortUsd", "caDeliveryUsd"] },
  { label: "Європа (Фінляндія)", keys: ["euInlandUsd", "euOceanUsd", "euPortUsd", "euDeliveryUsd"] },
  { label: "ОАЕ", keys: ["aeInlandUsd", "aeOceanUsd", "aePortUsd", "aeDeliveryUsd"] },
]);

export const ACCENTS = ["#2b59ff", "#0e7c66", "#7a5af8", "#101828", "#c2410c", "#be185d", "#0891b2", "#c8f542"];
