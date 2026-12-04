"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getClient } from "@/lib/client/clients";
import { t } from "@/lib/shared/i18n";

export function ClientChip({ id }: { id: string }) {
  const [name, setName] = useState("");
  useEffect(() => {
    let live = true;
    getClient(id)
      .then((d) => live && setName(d.client.name))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [id]);
  return (
    <Link href={`/clients/${encodeURIComponent(id)}`} className="inline-flex h-10 max-w-full items-center gap-2 rounded-full border border-primary/30 bg-primary/8 px-4 text-sm font-semibold text-accent-text hover:bg-primary/12">
      <UserRound className="size-4 shrink-0" aria-hidden />
      <span className="truncate">{name ? t("Для клієнта: {v0}", { v0: name }) : t("Для клієнта")}</span>
    </Link>
  );
}
