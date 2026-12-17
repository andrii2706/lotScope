import type { AccuracyPeriod } from "@/types/accuracy";
import { L } from "@/lib/shared/i18n";

export const ACCURACY_PERIOD_LABEL: Record<AccuracyPeriod, string> = L({
  "90d": "90 днів",
  "12m": "12 місяців",
  all: "Увесь час",
});
