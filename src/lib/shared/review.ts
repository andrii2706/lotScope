import type { Approval, ExpertReview, Report, ReportReview, ReviewOutcome, Verdict } from "@/types/report";

export const REVIEW_STALE_HOURS = 24;
export const REVIEW_LINK_DAYS = 14;
const HOUR = 3_600_000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VERDICTS: Verdict[] = ["buy", "caution", "avoid"];
const MAX_USD = 500_000;

export const isOutcome = (v: unknown): v is ReviewOutcome => v === "approved" || v === "corrected";

export function isApproved(review: ReportReview | null | undefined): boolean {
  return review?.status === "approved";
}

export function isRequested(review: ReportReview | null | undefined): boolean {
  return review?.status === "requested";
}

export function waitingHours(review: ReportReview | null | undefined, now = Date.now()): number {
  if (!isRequested(review)) return 0;
  const at = Date.parse(review!.requestedAt);
  return Number.isFinite(at) ? Math.max(0, Math.floor((now - at) / HOUR)) : 0;
}

export function isStaleReview(review: ReportReview | null | undefined, now = Date.now()): boolean {
  return isRequested(review) && waitingHours(review, now) >= REVIEW_STALE_HOURS;
}

export function approvalLocked(requireApproval: boolean, report: Pick<Report, "review" | "saved" | "id">): boolean {
  return requireApproval && report.saved !== false && !report.id.startsWith("tmp-") && !isApproved(report.review);
}

export const canOverrideApproval = (role: string | undefined): boolean => role === "admin" || role === "lead" || role === "superadmin";

export function approvalOf(review: ReportReview | null | undefined): Approval | null {
  if (!review || !isApproved(review) || !review.approvedAt || !isOutcome(review.outcome)) return null;
  return { by: review.approvedBy, at: review.approvedAt, outcome: review.outcome };
}

export function reviewQueue<T extends Pick<Report, "review">>(reports: T[]): T[] {
  return reports
    .filter((r) => isRequested(r.review) && !r.review?.external)
    .toSorted((a, b) => (a.review?.requestedAt ?? "").localeCompare(b.review?.requestedAt ?? ""));
}

export function requestedReview(opts: { by: string; byId: string; external?: { email: string; name: string } | null; now?: Date }): ReportReview {
  return {
    status: "requested",
    outcome: null,
    requestedAt: (opts.now ?? new Date()).toISOString(),
    requestedBy: opts.by,
    requestedById: opts.byId,
    external: opts.external ?? null,
    approvedAt: null,
    approvedBy: "",
  };
}

export function approvedReview(prev: ReportReview | null | undefined, opts: { by: string; byId?: string; outcome: ReviewOutcome; now?: Date }): ReportReview {
  const at = (opts.now ?? new Date()).toISOString();
  return {
    status: "approved",
    outcome: opts.outcome,
    requestedAt: prev?.requestedAt ?? at,
    requestedBy: prev?.requestedBy ?? opts.by,
    requestedById: prev?.requestedById ?? opts.byId ?? "",
    external: prev?.external ?? null,
    approvedAt: at,
    approvedBy: opts.by,
  };
}

export function normalizeEmail(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const email = v.trim().toLowerCase().slice(0, 200);
  return EMAIL_RE.test(email) ? email : null;
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const usd = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(Math.max(v, 0), MAX_USD)) : 0);

export interface ExternalReviewInput {
  review: ExpertReview;
  outcome: ReviewOutcome;
}

export function normalizeExternalReview(input: unknown, partsCount: number, tags: string[], now = new Date()): ExternalReviewInput | { error: string } {
  const body = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const name = str(body.name, 120);
  if (!name) return { error: "Вкажіть своє ім'я." };
  if (!isOutcome(body.outcome)) return { error: "Оберіть, чи погоджуєте ви оцінку." };
  const min = usd(body.repairMinUsd);
  const max = usd(body.repairMaxUsd);
  if (min > max) return { error: "Мінімальна вартість ремонту не може перевищувати максимальну." };
  const rawParts = Array.isArray(body.parts) ? body.parts : [];
  const parts = Array.from({ length: partsCount }, (_, i) => {
    const p = (rawParts[i] && typeof rawParts[i] === "object" ? rawParts[i] : {}) as Record<string, unknown>;
    const a = usd(p.costMinUsd);
    const b = usd(p.costMaxUsd);
    return { agree: typeof p.agree === "boolean" ? p.agree : null, costMinUsd: Math.min(a, b), costMaxUsd: Math.max(a, b), note: str(p.note, 300) };
  });
  const tag = typeof body.lessonTag === "string" && tags.includes(body.lessonTag) ? body.lessonTag : (tags[tags.length - 1] ?? "");
  const lesson = str(body.lesson, 600);
  return {
    outcome: body.outcome,
    review: {
      expert: name,
      verdict: VERDICTS.includes(body.verdict as Verdict) ? (body.verdict as Verdict) : "",
      repairMinUsd: min,
      repairMaxUsd: max,
      parts,
      missedParts: str(body.missedParts, 600),
      comment: str(body.comment, 2000),
      lesson,
      lessonTag: tag,
      useLesson: Boolean(lesson),
      reviewedAt: now.toISOString(),
    },
  };
}

type RepairOverrides = { repairMinUsd?: number; repairMaxUsd?: number } | null | undefined;

export function repairChanged(before: RepairOverrides, after: RepairOverrides, ai: { repairMinUsd: number; repairMaxUsd: number }): boolean {
  const min = (o: RepairOverrides) => o?.repairMinUsd ?? ai.repairMinUsd;
  const max = (o: RepairOverrides) => o?.repairMaxUsd ?? ai.repairMaxUsd;
  return min(before) !== min(after) || max(before) !== max(after);
}
