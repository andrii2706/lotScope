"use client";

import { MessageSquarePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Select, toast } from "@/components/ui";
import { EventComposer } from "@/components/clients/EventComposer";
import { listClients } from "@/lib/client/clients";
import { closeQuickContact, openQuickContact, quickContactPreset, useQuickContactOpen } from "@/lib/client/quickContact";
import { wishSummary } from "@/lib/shared/clients";
import { t } from "@/lib/shared/i18n";
import type { ClientSummary } from "@/types/clients";

export function QuickContactButton() {
  return (
    <Button variant="secondary" onClick={() => openQuickContact()}>
      <MessageSquarePlus className="size-4" /> {t("Записати контакт")}
    </Button>
  );
}

export function QuickContactHost() {
  const open = useQuickContactOpen();
  if (!open) return null;
  return <QuickContactPanel />;
}

function QuickContactPanel() {
  const [clients, setClients] = useState<ClientSummary[] | null>(null);
  const [clientId, setClientId] = useState(quickContactPreset);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const keep = quickContactPreset();
    listClients()
      .then((d) => alive && setClients(d.clients.filter((c) => !["delivered", "lost"].includes(c.status) || c.id === keep)))
      .catch(() => alive && setClients([]));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeQuickContact();
    document.addEventListener("keydown", onKey);
    window.setTimeout(() => panel.current?.querySelector<HTMLElement>("button")?.focus(), 30);
    return () => {
      alive = false;
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const picked = clients?.find((c) => c.id === clientId);
  return (
    <div className="no-print modal modal-open modal-bottom z-50 sm:modal-middle" onPointerDown={(e) => e.target === e.currentTarget && closeQuickContact()}>
      <div ref={panel} role="dialog" aria-modal="true" aria-label={t("Записати контакт")} className="modal-box max-h-[92vh] w-full max-w-xl border border-base-300 p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{t("Записати контакт")}</h2>
          <button type="button" aria-label={t("Закрити")} onClick={() => closeQuickContact()} className="rounded-lg p-2 text-muted hover:bg-panel2 hover:text-ink">
            <X className="size-4" />
          </button>
        </div>
        {!clients ? (
          <p className="text-sm text-muted">{t("Завантажую…")}</p>
        ) : clients.length === 0 ? (
          <p className="text-sm text-muted">{t("Спершу додайте клієнта на сторінці «Клієнти».")}</p>
        ) : (
          <>
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium">{t("Клієнт")}</span>
              <Select value={clientId} onChange={setClientId} placeholder={t("Оберіть клієнта")} options={clients.map((c) => ({ value: c.id, label: [c.name, wishSummary(c.wish)].filter(Boolean).join(" · ") }))} />
            </label>
            {picked && (
              <div className="mt-4">
                <EventComposer
                  key={picked.id}
                  clientId={picked.id}
                  onSaved={() => {
                    toast({ title: t("Контакт записано"), body: picked.name, href: `/clients/${picked.id}`, tone: "good" }, 5000);
                    setClientId("");
                    closeQuickContact(true);
                  }}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
