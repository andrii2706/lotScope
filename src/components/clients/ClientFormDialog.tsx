"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, toast } from "@/components/ui";
import { ClientFields } from "@/components/clients/ClientFields";
import { createClient, getOwners, updateClient } from "@/lib/client/clients";
import { closeClientForm, useClientForm } from "@/lib/client/clientForm";
import { currentUser } from "@/lib/client/me";
import { EMPTY_WISH, normalizeInstagram } from "@/lib/shared/clients";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import type { ClientInput, ClientOwnerOption, ClientSummary } from "@/types/clients";

function draftOf(c: ClientSummary | null, me: string): ClientInput {
  if (!c) return { name: "", phone: "", email: "", messenger: "", instagram: "", source: "", channel: "", note: "", wish: { ...EMPTY_WISH }, ownerId: me };
  return { name: c.name, phone: c.phone, email: c.email, messenger: c.messenger, instagram: c.instagram, source: c.source, channel: c.channel, note: c.note, wish: c.wish, ownerId: c.ownerId ?? "" };
}

export function ClientFormHost() {
  const req = useClientForm();
  if (!req) return null;
  return <ClientFormDialog key={req.client?.id ?? "new"} client={req.client} />;
}

function ClientFormDialog({ client }: { client: ClientSummary | null }) {
  const router = useRouter();
  const [draft, setDraft] = useState<ClientInput>(() => draftOf(client, currentUser()?.id ?? ""));
  const [owners, setOwners] = useState<ClientOwnerOption[]>([]);
  const [canAssign, setCanAssign] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const box = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let alive = true;
    getOwners()
      .then((d) => {
        if (!alive) return;
        setOwners(d.owners);
        setCanAssign(d.canAssign);
      })
      .catch(() => null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeClientForm(null);
    document.addEventListener("keydown", onKey);
    box.current?.querySelector<HTMLInputElement>("input")?.focus();
    return () => {
      alive = false;
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.name.trim()) return setProblem(t("Вкажіть ім'я клієнта."));
    if (draft.instagram.trim() && !normalizeInstagram(draft.instagram)) {
      return setProblem(t("Вкажіть коректний Instagram username або посилання на профіль."));
    }
    setBusy(true);
    setProblem("");
    try {
      if (client) {
        const { ownerId, ...rest } = draft;
        const { client: saved } = await updateClient(client.id, ownerId && ownerId !== client.ownerId ? draft : rest);
        toast({ title: t("Зміни збережено"), body: saved.name, tone: "good" }, 2500);
        closeClientForm(saved);
      } else {
        const { client: saved } = await createClient({ ...draft, ownerId: draft.ownerId || currentUser()?.id || "" });
        toast({ title: t("Клієнта додано"), body: saved.name, tone: "good" }, 2500);
        closeClientForm(saved);
        router.push(`/clients/${saved.id}`);
      }
    } catch (err) {
      setProblem(userMessage(err, t("Не вдалося зберегти клієнта.")));
      setBusy(false);
    }
  }

  const title = client ? t("Редагувати клієнта") : t("Новий клієнт");
  return (
    <div className="no-print modal modal-open modal-bottom z-[55] sm:modal-middle" onMouseDown={(e) => e.target === e.currentTarget && closeClientForm(null)}>
      <form ref={box} onSubmit={save} noValidate role="dialog" aria-modal="true" aria-label={title} className="modal-box flex max-h-[94vh] w-full max-w-4xl flex-col border border-base-300 p-0">
        <header className="flex items-center justify-between gap-3 border-b border-base-300 px-5 py-4 sm:px-6">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" aria-label={t("Закрити")} onClick={() => closeClientForm(null)} className="btn btn-circle btn-ghost btn-sm">
            <X className="size-4" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <ClientFields value={draft} onChange={setDraft} owners={owners} canAssign={canAssign} invalidName={Boolean(problem) && !draft.name.trim()} />
        </div>
        <footer className="flex flex-wrap items-center gap-3 border-t border-base-300 bg-base-200/50 px-5 py-3.5 sm:px-6">
          {problem && (
            <p role="alert" className="w-full text-sm font-semibold text-error sm:order-last sm:w-auto sm:flex-1 sm:text-right">
              {problem}
            </p>
          )}
          <Button type="submit" disabled={busy}>
            {busy && <span className="loading loading-spinner loading-xs" />} {client ? t("Зберегти") : t("Зберегти клієнта")}
          </Button>
          <Button variant="secondary" onClick={() => closeClientForm(null)}>
            {t("Скасувати")}
          </Button>
        </footer>
      </form>
    </div>
  );
}
