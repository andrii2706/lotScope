import type { CostResult } from "@/types/pricing";
import type { Analysis, Report } from "@/types/report";
import { usd } from "./calc.ts";
import { t } from "./i18n.ts";

export interface Decision {
  risk: string;
  riskTone: "good" | "warn" | "bad";
  next: string;
  nextTone: "good" | "warn" | "bad";
}

export function mainRisk(report: { analysis: Pick<Analysis, "structuralRisk" | "structuralRiskNote" | "airbagAssessment" | "airbagNote" | "redFlags"> }): { text: string; tone: Decision["riskTone"] } {
  const a = report.analysis;
  if (a.structuralRisk === "high") return { text: a.structuralRiskNote || t("Високий ризик для силової структури"), tone: "bad" };
  if (a.airbagAssessment === "deployed") return { text: a.airbagNote || t("Подушки спрацювали"), tone: "bad" };
  const flag = a.redFlags.find((f) => f.trim());
  if (flag) return { text: flag, tone: "warn" };
  if (a.structuralRisk === "medium") return { text: a.structuralRiskNote || t("Можливі пошкодження силової структури"), tone: "warn" };
  return { text: t("Явних ризиків на фото не видно."), tone: "good" };
}

export function decide(report: Pick<Report, "analysis" | "lot" | "overrides">, cost: CostResult): Decision {
  const a = report.analysis;
  const risk = mainRisk(report);
  const bid = report.overrides.bidUsd ?? report.lot.bidUsd;
  const hasMarket = cost.marketPriceUsd > 0;
  let next: string;
  let nextTone: Decision["nextTone"] = "good";
  if (a.verdict === "avoid") {
    next = t("Не ставити, шукати інший лот");
    nextTone = "bad";
  } else if (hasMarket && cost.maxBidUsd === null) {
    next = t("Не ставити: вигоди не буде навіть з мінімальною ставкою");
    nextTone = "bad";
  } else if (hasMarket && cost.maxBidUsd !== null && bid > cost.maxBidUsd) {
    next = t("Ставка вже вища за максимум {v0}, не підвищувати", { v0: usd(cost.maxBidUsd) });
    nextTone = "bad";
  } else if (a.missingViews.length > 0 && a.verdict === "caution") {
    next = t("Запросити додаткові фото: {v0}", { v0: a.missingViews[0].replace(/^Фото\s+/i, "").replace(/^\p{Lu}/u, (c) => c.toLowerCase()) });
    nextTone = "warn";
  } else if (hasMarket && cost.maxBidUsd !== null) {
    next = t("Ставити до {v0}", { v0: usd(cost.maxBidUsd) });
  } else {
    next = t("Вказати ціну на ринку, щоб порахувати максимальну ставку");
    nextTone = "warn";
  }
  return { risk: risk.text, riskTone: risk.tone, next, nextTone };
}
