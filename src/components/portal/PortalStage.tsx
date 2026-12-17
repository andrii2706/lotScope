import { ChevronRight } from "lucide-react";
import { t } from "@/lib/shared/i18n";
import { PORTAL_PATH, PORTAL_PATH_LABEL, PORTAL_STAGES, PORTAL_STAGE_LABEL, stageProgress } from "@/lib/shared/portal";
import type { ClientStatus } from "@/types/clients";

export function PortalStage({ status }: { status: ClientStatus }) {
  const { done, total } = stageProgress(status);
  return (
    <section className="card p-4 sm:p-5" aria-label={t("Етап угоди")}>
      <p className="mb-2.5 text-xs font-semibold uppercase tracking-[0.05em] text-muted">{t("Етап угоди")}</p>
      <div className="flex gap-1" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={PORTAL_STAGE_LABEL[status]}>
        {PORTAL_STAGES.map((s, i) => (
          <span key={s} className={`h-1.5 flex-1 rounded-full ${i < done ? "bg-accent" : "bg-panel2"}`} />
        ))}
      </div>
      <p className="mt-2.5 font-bold">{PORTAL_STAGE_LABEL[status]}</p>
      {status !== "lost" && (
        <p className="mt-0.5 text-[13px] text-muted">
          {PORTAL_PATH.map((s, i) => (
            <span key={s}>
              {i > 0 && <ChevronRight aria-hidden className="mx-0.5 inline size-3.5 align-[-2px]" />}
              <span className={s === status ? "font-semibold text-ink" : ""}>{PORTAL_PATH_LABEL[s]}</span>
            </span>
          ))}
        </p>
      )}
    </section>
  );
}
