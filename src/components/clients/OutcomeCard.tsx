"use client";

import { BadgeCheck, CircleX, Pencil, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui";
import { askOutcome } from "@/lib/client/outcome";
import { useReports } from "@/lib/client/store";
import { INTERACTION_KINDS } from "@/lib/shared/clients";
import { usd } from "@/lib/shared/calc";
import { fmtDate, fmtInt, t } from "@/lib/shared/i18n";
import { LOST_REASON_LABEL } from "@/lib/shared/outcome";
import type { ClientDetail } from "@/types/clients";

export function OutcomeCard({ data, onChanged }: { data: ClientDetail; onChanged: () => void }) {
  const c = data.client;
  const all = useReports();
  const ids = new Set(data.reports.map((r) => r.id));
  const mine = all.filter((r) => ids.has(r.id));
  const shared = mine.filter((r) => r.share).length;
  const viewed = mine.filter((r) => (r.share?.views ?? 0) > 0).length;
  const contacts = data.events.filter((e) => INTERACTION_KINDS.includes(e.kind)).length;
  const [now] = useState(() => Date.now());
  const end = c.outcome ? Date.parse(c.outcome.at) : now;
  const days = Math.max(0, Math.round((end - Date.parse(c.createdAt)) / 86_400_000));
  const o = c.outcome;
  const notBought = o?.kind === "bought" ? data.reports.filter((r) => r.id !== o.reportId).length : o?.kind === "lost" ? data.reports.length : 0;

  const edit = async (status: "bought" | "lost") => {
    if (await askOutcome(c, status === "bought" ? (c.status === "delivered" ? "delivered" : "bought") : "lost")) onChanged();
  };

  const stats: [string, string][] = [
    [t("Підібрано авто"), fmtInt(data.reports.length)],
    [t("Надіслано клієнту"), fmtInt(shared)],
    [t("Клієнт переглянув"), fmtInt(viewed)],
    [t("Контактів"), fmtInt(contacts)],
    [o ? t("Днів до рішення") : t("Днів у роботі"), fmtInt(days)],
  ];

  return (
    <section className="card mb-5 overflow-hidden">
      <dl className="grid grid-cols-2 border-b border-line sm:grid-cols-5">
        {stats.map(([label, value], i) => (
          <div key={label} className={`px-4 py-3 ${i ? "sm:border-l sm:border-line" : ""}`}>
            <dt className="text-xs font-medium text-muted">{label}</dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {o?.kind === "bought" ? (
        <div className="flex flex-wrap items-center gap-3 bg-good-bg px-4 py-3">
          <Trophy className="size-5 shrink-0 text-good" />
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-semibold text-good">{t("Купив")}: </span>
            {o.reportId ? (
              <Link href={`/report/${o.reportId}`} className="font-semibold hover:underline">
                {o.car}
              </Link>
            ) : (
              <span className="font-semibold">{o.car}</span>
            )}
            {o.priceUsd > 0 && ` · ${usd(o.priceUsd)}`} · {fmtDate(o.at, { day: "numeric", month: "long", year: "numeric" })}
            {notBought > 0 && <span className="text-muted"> · {t("інших авто не куплено: {v0}", { v0: notBought })}</span>}
            {o.note && <span className="block text-xs text-muted">{o.note}</span>}
          </p>
          <Button variant="ghost" onClick={() => void edit("bought")}>
            <Pencil className="size-4" /> {t("Змінити")}
          </Button>
        </div>
      ) : o?.kind === "lost" ? (
        <div className="flex flex-wrap items-center gap-3 bg-bad-bg px-4 py-3">
          <CircleX className="size-5 shrink-0 text-bad" />
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-semibold text-bad">{t("Не купив")}: </span>
            <span className="font-semibold">{LOST_REASON_LABEL[o.reason]}</span> · {fmtDate(o.at, { day: "numeric", month: "long", year: "numeric" })}
            {notBought > 0 && <span className="text-muted"> · {t("запропоновано авто: {v0}", { v0: notBought })}</span>}
            {o.note && <span className="block text-xs text-muted">{o.note}</span>}
          </p>
          <Button variant="ghost" onClick={() => void edit("lost")}>
            <Pencil className="size-4" /> {t("Змінити")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3 px-4 py-3">
          <BadgeCheck className="size-5 shrink-0 text-muted" />
          <p className="min-w-0 flex-1 text-sm text-muted">{t("Угоду ще не закрито. Коли клієнт купить авто або відмовиться, позначте це тут: так видно, скільки авто менеджер продав.")}</p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => void edit("bought")}>
              <Trophy className="size-4" /> {t("Купив авто")}
            </Button>
            <Button variant="secondary" onClick={() => void edit("lost")}>
              <CircleX className="size-4" /> {t("Відмовився")}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
