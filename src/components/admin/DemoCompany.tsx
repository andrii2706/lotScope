"use client";

import { Copy, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button, toast } from "@/components/ui";
import { copyText } from "@/lib/client/clipboard";
import { t } from "@/lib/shared/i18n";

interface DemoResult {
  companyName: string;
  password: string;
  users: { email: string; name: string; role: string }[];
}

export function DemoCompany({ onCreate }: { onCreate: (b: Record<string, unknown>) => Promise<Record<string, unknown> | null> }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<DemoResult | null>(null);

  const create = async (market: "ua" | "pl") => {
    setBusy(true);
    const r = await onCreate({ action: "createDemo", market });
    setBusy(false);
    if (r && typeof r.password === "string") setResult(r as unknown as DemoResult);
  };

  const text = result ? [`${result.companyName}`, `${t("Пароль")}: ${result.password}`, ...result.users.map((u) => `${u.role}: ${u.email}`)].join("\n") : "";

  return (
    <section className="card mb-5 p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <Sparkles className="size-5 text-accent-text" /> {t("Демо-компанія для показу")}
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        {t("Створює окрему компанію з командою, 12 звітами, клієнтами на всіх етапах, нагадуваннями й цілями. Усі звіти позначені як демо. Зручно для показу інвесторам і клієнтам.")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={() => void create("ua")} disabled={busy}>
          {busy ? <span aria-hidden className="loading loading-ring loading-sm" /> : <Sparkles className="size-4" />} {t("Створити демо (Україна)")}
        </Button>
        <Button variant="secondary" onClick={() => void create("pl")} disabled={busy}>
          {t("Створити демо (Польща)")}
        </Button>
      </div>
      {result && (
        <div className="mt-4 rounded-xl border border-good/30 bg-good-bg p-4 text-sm">
          <p className="font-semibold text-good">{t("Готово: «{v0}»", { v0: result.companyName })}</p>
          <p className="mt-1 text-muted">{t("Пароль показано один раз. Однаковий для всіх демо-акаунтів.")}</p>
          <p className="mt-2 font-mono text-[13px]">{result.password}</p>
          <ul className="mt-2 space-y-0.5 font-mono text-xs">
            {result.users.map((u) => (
              <li key={u.email}>
                {u.role.padEnd(8, " ")} {u.email} · {u.name}
              </li>
            ))}
          </ul>
          <Button variant="secondary" className="mt-3" onClick={async () => (await copyText(text)) && toast({ title: t("Доступи скопійовано"), tone: "good" }, 3000)}>
            <Copy className="size-4" /> {t("Копіювати доступи")}
          </Button>
        </div>
      )}
    </section>
  );
}
