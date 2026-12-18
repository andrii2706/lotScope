import { Check } from "lucide-react";
import { fmtDate, t } from "@/lib/shared/i18n";
import { JOURNEY_CLIENT_LABEL, JOURNEY_STEPS, currentJourney } from "@/lib/shared/portal";
import type { JourneyEntry } from "@/types/portal";

export function PortalJourney({ car, entries, onPhoto }: { car: string; entries: JourneyEntry[]; onPhoto: (src: string) => void }) {
  const current = currentJourney(entries);
  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[17px] font-bold">{t("Шлях вашого авто")}</h2>
        {car && <span className="text-xs text-muted">{car}</span>}
      </div>
      <ol className="mt-4 space-y-3">
        {JOURNEY_STEPS.map((s, i) => {
          const entry = entries.find((e) => e.step === s);
          const passed = i < current || (entry && i === current);
          const now = i === current;
          return (
            <li key={s} className="grid grid-cols-[28px_1fr] items-start gap-2.5">
              <span
                aria-hidden
                className={`grid size-6 place-items-center rounded-full text-xs font-bold ${
                  now ? "border-2 border-accent-text text-accent-text" : passed ? "bg-accent text-accent-ink" : "bg-panel2 text-muted"
                }`}
              >
                {passed && !now ? <Check className="size-3.5" /> : i + 1}
              </span>
              <div className="min-w-0">
                <p className={`text-sm ${now ? "font-bold" : passed ? "font-semibold" : "text-muted"}`}>
                  {JOURNEY_CLIENT_LABEL[s]}
                  {now && <span className="sr-only"> · {t("поточний етап")}</span>}
                </p>
                {entry && (
                  <p className="text-xs text-muted">
                    {fmtDate(`${entry.at}T12:00:00Z`, { day: "numeric", month: "long" })}
                    {entry.note ? ` · ${entry.note}` : ""}
                  </p>
                )}
                {entry?.photo && (
                  <button type="button" onClick={() => onPhoto(entry.photo as string)} className="mt-2 block w-full overflow-hidden rounded-lg" aria-label={t("Збільшити фото")}>
                    <img src={entry.photo} alt={t("Фото: {v0}", { v0: JOURNEY_CLIENT_LABEL[s] })} className="aspect-video w-full object-cover" />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
