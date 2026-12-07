"use client";

import { Pencil, Target } from "lucide-react";
import { useState } from "react";
import { Button, NumberInput } from "@/components/ui";
import { api } from "@/lib/client/api";
import { userMessage } from "@/lib/shared/errors";
import { fmtInt, t } from "@/lib/shared/i18n";
import type { Goals } from "@/types/prefs";
import type { ActivityData, MemberStats } from "@/types/team";

const KEYS: (keyof Goals)[] = ["analyses", "contacts", "deals"];
const LABEL = (k: keyof Goals) => ({ analyses: t("Аналізи"), contacts: t("Контакти"), deals: t("Угоди") })[k];

function monthPace(now = new Date()): number {
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return Math.min(1, (now.getDate() - 1 + now.getHours() / 24) / days);
}

function Bar({ done, goal, pace }: { done: number; goal: number; pace: number }) {
  if (!goal) return <span className="text-xs text-faint">{t("без цілі")}</span>;
  const pct = Math.min(100, (done / goal) * 100);
  const tone = done >= goal ? "bg-good" : done >= goal * pace * 0.85 ? "bg-accent" : "bg-warn";
  return (
    <span className="block">
      <span className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold tabular-nums">
          {fmtInt(done)} / {fmtInt(goal)}
        </span>
        <span className="text-faint">{Math.round(pct)} %</span>
      </span>
      <span className="relative mt-1 block h-1.5 rounded-full bg-line" role="img" aria-label={`${done} / ${goal}`}>
        <span className={`absolute inset-y-0 left-0 rounded-full ${tone}`} style={{ width: `${pct}%` }} />
        <span className="absolute -top-0.5 h-2.5 w-px bg-ink/40" style={{ left: `${pace * 100}%` }} title={t("Де треба бути сьогодні")} />
      </span>
    </span>
  );
}

export function GoalsPanel({ data, people, onChanged }: { data: ActivityData; people: MemberStats[]; onChanged: () => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Goals>({ analyses: 0, contacts: 0, deals: 0 });
  const [error, setError] = useState("");
  const pace = monthPace();
  const rows = people.filter((m) => data.goals[m.id]);
  if (!rows.length) return null;
  const anyGoal = rows.some((m) => KEYS.some((k) => data.goals[m.id].goals[k] > 0));

  const save = async (userId: string, goals: Goals | null) => {
    try {
      await api("/api/team/goals", { method: "PUT", body: { userId, goals } });
      setEditing(null);
      onChanged();
    } catch (e) {
      setError(userMessage(e));
    }
  };

  return (
    <section className="card mb-5 p-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Target className="size-4 text-muted" /> {t("Цілі на цей місяць")}
        </h2>
        <span className="text-xs text-muted">{t("Риска на смузі — де треба бути сьогодні, щоб виконати план")}</span>
      </div>
      {!anyGoal && <p className="mb-2 text-sm text-muted">{data.canEditGoals ? t("Цілі ще не задано. Задайте їх для всіх у «Налаштуваннях» або окремій людині кнопкою праворуч.") : t("Керівник ще не задав вам цілі на місяць.")}</p>}
      {error && <p className="mb-2 text-sm text-bad">{error}</p>}
      <ul className="divide-y divide-line">
        {rows.map((m) => {
          const g = data.goals[m.id];
          return (
            <li key={m.id} className="py-3">
              <div className="grid items-center gap-x-5 gap-y-2 sm:grid-cols-[10rem_repeat(3,minmax(0,1fr))_auto]">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{m.name}</span>
                  {g.custom && <span className="text-[11px] text-faint">{t("особиста ціль")}</span>}
                </span>
                {KEYS.map((k) => (
                  <span key={k} className="min-w-0">
                    <span className="block text-[11px] font-medium text-muted">{LABEL(k)}</span>
                    <Bar done={g.done[k]} goal={g.goals[k]} pace={pace} />
                  </span>
                ))}
                {data.canEditGoals && (
                  <button
                    type="button"
                    aria-label={t("Змінити ціль для {v0}", { v0: m.name })}
                    onClick={() => {
                      setDraft(g.goals);
                      setEditing(editing === m.id ? null : m.id);
                    }}
                    className="justify-self-start rounded-lg p-2 text-muted hover:bg-panel2 hover:text-ink sm:justify-self-end"
                  >
                    <Pencil className="size-4" />
                  </button>
                )}
              </div>
              {editing === m.id && (
                <div className="mt-3 grid items-end gap-3 rounded-xl bg-panel2 p-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto_auto]">
                  {KEYS.map((k) => (
                    <label key={k} className="block">
                      <span className="mb-1 block text-xs font-medium">{LABEL(k)}</span>
                      <NumberInput value={draft[k]} onChange={(v) => setDraft({ ...draft, [k]: Math.round(v) })} />
                    </label>
                  ))}
                  <Button onClick={() => void save(m.id, draft)}>{t("Зберегти")}</Button>
                  {g.custom && (
                    <Button variant="secondary" onClick={() => void save(m.id, null)}>
                      {t("Як у компанії")}
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
