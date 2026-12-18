"use client";

import { Copy, Mail, MessageCircle, Send, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "@/components/ui";
import { copyText } from "@/lib/client/clipboard";
import { fmtDate, t } from "@/lib/shared/i18n";
import { messageLink } from "@/lib/shared/messages";
import { SHOP_LINK_DAYS } from "@/lib/shared/shops";
import type { ContactChannel } from "@/types/clients";
import type { ShopSnapshot } from "@/types/shops";

const CHANNELS: { channel: ContactChannel; label: string; icon: typeof Send }[] = [
  { channel: "telegram", label: "Telegram", icon: Send },
  { channel: "viber", label: "Viber", icon: MessageCircle },
  { channel: "whatsapp", label: "WhatsApp", icon: MessageCircle },
  { channel: "email", label: "Email", icon: Mail },
];

export function SendToShopDialog({ shop, email, url, expiresAt, car, onClose }: { shop: ShopSnapshot; email: string; url: string; expiresAt: string; car: string; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const message = t("Добрий день! Оцініть, будь ласка, ремонт {v0}. Фото й пошкодження за посиланням, там же можна вписати ціну і строк: {v1}", { v0: car, v1: url });
  const target = { phone: shop.phone, messenger: "", email };

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const copy = async (what: string) => {
    const ok = await copyText(what);
    toast({ title: ok ? t("Скопійовано") : t("Не вдалося скопіювати. Виділіть текст і скопіюйте вручну."), tone: ok ? "good" : "bad" }, 4000);
  };

  return (
    <div className="no-print modal modal-open z-[60] backdrop-blur-sm" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="send-shop-title" onMouseDown={(e) => e.stopPropagation()} className="modal-box rise relative max-w-lg border border-base-300 p-6">
        <button ref={closeRef} type="button" aria-label={t("Закрити")} onClick={onClose} className="btn btn-circle btn-ghost btn-sm absolute right-3 top-3">
          <X className="size-4.5" />
        </button>
        <h2 id="send-shop-title" className="pr-8 text-lg font-semibold tracking-tight">
          {t("Надіслати в СТО")}
        </h2>
        <p className="mt-1.5 text-sm text-muted">{t("СТО отримає посилання на звіт без ставки, ринкової ціни, оцінки ремонту й даних клієнта: фото, пошкодження, деталі. За посиланням воно вписує свою ціну й строк.")}</p>
        <p className="mt-4 font-semibold">{shop.name}</p>
        <p className="text-[13px] text-muted">{[shop.city, shop.phone].filter(Boolean).join(" · ")}</p>
        <label className="mt-3 block text-[13px] font-medium">
          {t("Посилання · діє {v0} днів, до {v1}", { v0: SHOP_LINK_DAYS, v1: fmtDate(expiresAt) })}
          <div className="mt-1.5 flex gap-2">
            <input className="input w-full" value={url} readOnly onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn border-base-300 bg-base-100" onClick={() => void copy(url)}>
              <Copy /> {t("Копіювати")}
            </button>
          </div>
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          {CHANNELS.map(({ channel, label, icon: Icon }) => {
            const link = messageLink(channel, target, message, t("Оцінка ремонту: {v0}", { v0: car }));
            if (!link) return null;
            return (
              <a
                key={channel}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm border-base-300 bg-base-100"
                onClick={() => {
                  if (link.copy) void copy(message);
                }}
              >
                <Icon /> {label}
              </a>
            );
          })}
          <button type="button" className="btn btn-sm border-base-300 bg-base-100" onClick={() => void copy(message)}>
            <Copy /> {t("Копіювати текст")}
          </button>
        </div>
        <p className="mt-4 text-[13px] text-muted">{t("Посилання показуємо лише зараз. Якщо надішлете ще раз, старе посилання перестане діяти, а ціна СТО залишиться.")}</p>
        <p className="mt-1 text-[13px] text-muted">{t("Коли СТО відповість, ви отримаєте сповіщення.")}</p>
      </div>
    </div>
  );
}
