import { L } from "@/lib/shared/i18n";
import type { QuoteCurrency, ShopPriceLevel, ShopSpec } from "@/types/shops";

export const SHOP_SPEC_LABEL: Record<ShopSpec, string> = L({
  body: "Кузов",
  paint: "Фарбування",
  frame: "Рама і геометрія",
  electrics: "Електрика",
  ev: "Електромобілі",
  mechanics: "Двигун і ходова",
});

export const SHOP_PRICE_LABEL: Record<ShopPriceLevel, string> = L({
  low: "низькі",
  mid: "середні",
  high: "високі",
});

export const QUOTE_CURRENCY_LABEL: Record<QuoteCurrency, string> = L({
  uah: "грн",
  usd: "$",
  pln: "zł",
});
