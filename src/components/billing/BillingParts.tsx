"use client";

import { Check, CircleAlert, CircleX, Clock } from "lucide-react";
import { ORDER_STATUS_LABEL, fmtMoney } from "@/lib/shared/billing";
import { fmtNum } from "@/lib/shared/i18n";
import type { OrderStatus } from "@/types/billing";

export const money = (amount: number, currency: string) => fmtMoney(amount, currency, (n, o) => fmtNum(n, o));

const TONE: Record<OrderStatus, string> = {
  paid: "text-good",
  pending: "text-warn",
  failed: "text-bad",
  cancelled: "text-muted",
};

const ICON = { paid: Check, pending: Clock, failed: CircleX, cancelled: CircleAlert };

export function OrderStatusText({ status }: { status: OrderStatus }) {
  const Icon = ICON[status];
  return (
    <span className={`inline-flex items-center gap-1 font-bold ${TONE[status]}`}>
      <Icon className="size-4" /> {ORDER_STATUS_LABEL[status]}
    </span>
  );
}
