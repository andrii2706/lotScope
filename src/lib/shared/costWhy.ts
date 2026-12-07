import type { CostLine } from "@/types/pricing";
import type { CostOverrides } from "@/types/report";
import { t } from "./i18n.ts";

export interface WhyContext {
  overrides: CostOverrides;
  repairSource: "ai" | "expert" | "manual";
  marketPl: boolean;
}

const TARIFF = new Set(["inlandUs", "ocean", "portUa", "broker", "deliveryUa", "certification", "companyFee", "firstService"]);
const LAW = new Set(["duty", "excise", "vat", "pension"]);

export function lineWhy(line: CostLine, ctx: WhyContext): string {
  if (line.editable && ctx.overrides[line.editable] !== undefined) return t("змінено вручну в цьому звіті");
  if (line.key === "bid") return t("ставка з даних лота");
  if (line.key === "auctionFee") return t("тариф аукціону за сумою ставки");
  if (line.key === "repair") {
    if (ctx.repairSource === "expert") return t("оцінка експерта СТО");
    if (ctx.repairSource === "manual") return t("вилку ремонту змінено вручну");
    return t("оцінка ШІ за фото, середина вилки");
  }
  if (LAW.has(line.key)) return ctx.marketPl ? t("за ставками податків Польщі") : t("за формулою Митного кодексу");
  if (TARIFF.has(line.key)) return t("тариф компанії з налаштувань");
  return "";
}

export function repairSourceOf(overrides: CostOverrides, expert?: { repairMinUsd: number; repairMaxUsd: number } | null): WhyContext["repairSource"] {
  if (overrides.repairMinUsd === undefined && overrides.repairMaxUsd === undefined) return "ai";
  const min = overrides.repairMinUsd ?? -1;
  const max = overrides.repairMaxUsd ?? -1;
  if (expert && expert.repairMaxUsd > 0 && Math.round(min) === Math.round(Math.min(expert.repairMinUsd, expert.repairMaxUsd)) && Math.round(max) === Math.round(Math.max(expert.repairMinUsd, expert.repairMaxUsd))) return "expert";
  return "manual";
}
