"use client";

import { STATUS_LABEL, STATUS_TONE } from "@/lib/shared/clients";
import type { ClientStatus } from "@/types/clients";

const TONE = {
  info: "badge-soft badge-info",
  warn: "badge-soft badge-warning",
  good: "badge-soft badge-success",
  bad: "badge-soft badge-error",
  muted: "badge-ghost text-muted",
};

export function StatusPill({ status }: { status: ClientStatus }) {
  return <span className={`badge badge-sm shrink-0 font-semibold ${TONE[STATUS_TONE[status]]}`}>{STATUS_LABEL[status]}</span>;
}
