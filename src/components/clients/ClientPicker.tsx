"use client";

import Link from "next/link";
import { UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Select } from "@/components/ui";
import { listClients } from "@/lib/client/clients";
import { wishSummary } from "@/lib/shared/clients";
import { t } from "@/lib/shared/i18n";
import type { ClientSummary } from "@/types/clients";

export function ClientPicker({ value, onChange, disabled }: { value: string; onChange: (id: string) => void; disabled?: boolean }) {
  const [clients, setClients] = useState<ClientSummary[] | null>(null);

  useEffect(() => {
    let alive = true;
    listClients()
      .then((d) => alive && setClients(d.clients.filter((c) => !["delivered", "lost"].includes(c.status) || c.id === value)))
      .catch(() => alive && setClients([]));
    return () => {
      alive = false;
    };
  }, [value]);

  if (!clients) return null;
  const picked = clients.find((c) => c.id === value);
  return (
    <section className="card flex flex-wrap items-end gap-3 p-4 sm:p-5">
      <span className="hidden size-10 shrink-0 place-items-center rounded-xl bg-panel2 text-muted sm:grid">
        <UserRound className="size-5" />
      </span>
      <label className="min-w-0 flex-1">
        <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Для клієнта")}</span>
        {clients.length ? (
          <Select
            value={value}
            onChange={onChange}
            disabled={disabled}
            options={[{ value: "", label: t("Без клієнта") }, ...clients.map((c) => ({ value: c.id, label: [c.name, wishSummary(c.wish)].filter(Boolean).join(" · ") }))]}
          />
        ) : (
          <span className="block text-sm text-muted">
            {t("Клієнтів ще немає.")}{" "}
            <Link href="/clients" className="font-bold text-accent-text hover:underline">
              {t("Додати клієнта")}
            </Link>
          </span>
        )}
      </label>
      {picked && <span className="w-full text-xs text-muted sm:w-auto">{t("Звіт з'явиться в картці клієнта.")}</span>}
    </section>
  );
}
