"use client";

import { useEffect, useState } from "react";
import { BadgePercent, Send } from "lucide-react";
import { Button, Notice } from "@/components/ui";
import { userMessage, responseMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import type { ReferralInvite } from "@/types/partners";

interface Code {
  ref: string;
  partner: string;
}

export function AccessRequest() {
  const [code, setCode] = useState<Code>({ ref: "", partner: "" });
  const [invite, setInvite] = useState<ReferralInvite | null>(null);
  const [open, setOpen] = useState(false);
  const [company, setCompany] = useState("");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      const q = new URLSearchParams(window.location.search);
      setCode({ ref: q.get("ref") ?? "", partner: q.get("partner") ?? "" });
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!code.ref && !code.partner) return;
    let alive = true;
    const q = new URLSearchParams(code.partner ? { partner: code.partner } : { ref: code.ref });
    void fetch(`/api/public/referral?${q}`)
      .then((r) => r.json())
      .then((d: { invite?: ReferralInvite | null }) => alive && setInvite(d.invite ?? null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [code]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!company.trim() || !name.trim() || !contact.trim()) {
      setError(t("Заповніть усі три поля."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/public/referral", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ company, name, contact, ...code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(responseMessage("/api/public/referral", res.status, data, t("Не вдалося надіслати заявку. Спробуйте ще раз.")));
      setSent(true);
    } catch (err) {
      setError(userMessage(err, t("Не вдалося надіслати заявку. Спробуйте ще раз.")));
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto mt-5 max-w-md space-y-3">
      {invite && (
        <div role="status" className="flex items-start gap-2.5 rounded-xl bg-primary/10 px-4 py-3 text-sm text-ink">
          <BadgePercent className="mt-0.5 size-4.5 shrink-0 text-primary" />
          <p>
            {code.partner ? t("Вас запросив {v0}.", { v0: invite.name }) : t("Вас запросила компанія «{v0}».", { v0: invite.name })}{" "}
            {invite.discountPct > 0 && t("Перший місяць — зі знижкою {v0} %.", { v0: invite.discountPct })}
          </p>
        </div>
      )}
      {sent ? (
        <Notice tone="good" title={t("Заявку надіслано")}>
          {t("Ми зв'яжемося з вами, щоб підключити компанію.")}
        </Notice>
      ) : !open ? (
        <button type="button" className="btn btn-ghost btn-sm w-full" onClick={() => setOpen(true)}>
          {t("Ще немає доступу? Залишити заявку")}
        </button>
      ) : (
        <form onSubmit={submit} noValidate className="card space-y-3 p-4">
          <h2 className="font-display text-base font-extrabold">{t("Заявка на доступ для компанії")}</h2>
          <label className="block text-[13px] font-medium">
            {t("Назва компанії")}
            <input className="input mt-1.5 w-full" value={company} maxLength={120} onChange={(e) => setCompany(e.target.value)} />
          </label>
          <label className="block text-[13px] font-medium">
            {t("Ваше ім'я")}
            <input className="input mt-1.5 w-full" value={name} maxLength={80} autoComplete="name" onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block text-[13px] font-medium">
            {t("Телефон або пошта")}
            <input className="input mt-1.5 w-full" value={contact} maxLength={120} autoComplete="tel" onChange={(e) => setContact(e.target.value)} />
          </label>
          {error && (
            <p role="alert" className="text-sm font-semibold text-error">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? <span className="loading loading-ring loading-sm" /> : <Send />} {t("Надіслати заявку")}
          </Button>
        </form>
      )}
    </div>
  );
}
