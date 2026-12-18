"use client";

import { Check, CircleCheck, Clock, MapPin, Phone, Send, Star, Store, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui";
import { SendToShopDialog } from "@/components/shops/SendToShopDialog";
import { QUOTE_CURRENCY_LABEL, SHOP_PRICE_LABEL, SHOP_SPEC_LABEL } from "@/config/shops";
import { sendToShop } from "@/lib/client/shops";
import { money, moneyRange, type Money } from "@/lib/shared/calc";
import { userMessage } from "@/lib/shared/errors";
import { fmtDate, fmtDateTime, fmtInt, fmtNum, t } from "@/lib/shared/i18n";
import { clientShopCards, shopCards, type ShopCard } from "@/lib/shared/shops";
import type { ReportShopsData, ShopQuote, ShopRequestCreated } from "@/types/shops";

const quoteText = (q: ShopQuote, m: Money) => {
  const own = `${fmtInt(q.amount)} ${QUOTE_CURRENCY_LABEL[q.currency]}`;
  const converted = money(q.amountUsd, m);
  if (q.currency === "usd" && m.currency === "USD") return converted;
  if (q.currency === "pln" && m.currency === "PLN") return own;
  return `${converted} (${own})`;
};

export function RecommendedShops({
  data,
  money: m,
  reportId,
  car,
  forClient,
  canSend,
  canApply,
  canSettings,
  onApply,
  onChanged,
}: {
  data: ReportShopsData;
  money: Money;
  reportId: string;
  car: string;
  forClient: boolean;
  canSend: boolean;
  canApply: boolean;
  canSettings: boolean;
  onApply: (minUsd: number, maxUsd: number) => void;
  onChanged: () => void;
}) {
  const [sent, setSent] = useState<{ card: ShopCard; email: string; created: ShopRequestCreated } | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const cards = forClient ? clientShopCards(data) : shopCards(data);

  if (cards.length === 0) {
    if (forClient || !canSettings || data.total > 0) return null;
    return (
      <section id="shops" className="mt-8 scroll-mt-24">
        <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="flex items-center gap-2 text-sm text-muted">
            <Store className="size-5" /> {t("Додайте СТО, з якими працює компанія, і звіт радитиме ті, що підходять до пошкоджень.")}
          </p>
          <Link href="/settings#shops" className="btn btn-sm border-base-300 bg-base-100">
            {t("Додати СТО")}
          </Link>
        </div>
      </section>
    );
  }

  const send = async (card: ShopCard) => {
    if (!card.match) return;
    setBusy(card.key);
    setError("");
    try {
      const created = await sendToShop(reportId, card.match.shop.id);
      setSent({ card, email: card.match.shop.email, created });
      onChanged();
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setBusy("");
    }
  };

  return (
    <section id="shops" className="mt-8 scroll-mt-24" aria-labelledby="shops-title">
      <div className="card p-5 sm:p-6">
        <h2 id="shops-title" className="flex items-center gap-2 text-lg font-bold">
          <Store className="size-5 text-muted" /> {forClient ? t("Рекомендований СТО") : t("Рекомендовані СТО")}
        </h2>
        {!forClient && data.needs.length > 0 && (
          <p className="mt-1 text-sm text-muted">{t("Ваші СТО, що підходять до пошкоджень: {v0}.", { v0: data.needs.map((n) => SHOP_SPEC_LABEL[n].toLowerCase()).join(", ") })}</p>
        )}

        <ul className="mt-4 space-y-3">
          {cards.map((card) => {
            const mt = card.match;
            const q = card.request?.quote ?? null;
            const phone = card.snapshot.phone.replace(/[^\d+]/g, "");
            return (
              <li key={card.key} className="rounded-xl border border-line p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{card.snapshot.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
                      {card.snapshot.city && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin aria-hidden className="size-3.5" /> {card.snapshot.city}
                        </span>
                      )}
                      {!forClient && mt?.shop.contact && <span>{mt.shop.contact}</span>}
                      {card.snapshot.phone && <span>{card.snapshot.phone}</span>}
                    </p>
                  </div>
                  {!forClient && mt && mt.shop.rating > 0 && (
                    <span className="badge shrink-0 gap-1 bg-base-content/10 font-semibold text-base-content">
                      <Star aria-hidden className="size-3.5 fill-current text-warn" /> {t("Оцінка компанії {v0} з 5", { v0: mt.shop.rating })}
                    </span>
                  )}
                </div>

                {!forClient && mt && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {mt.covered.map((s) => (
                      <span key={s} className="badge badge-sm gap-1 bg-good-bg font-semibold text-good">
                        <Check aria-hidden className="size-3" /> {SHOP_SPEC_LABEL[s]}
                      </span>
                    ))}
                    {mt.missing.map((s) => (
                      <span key={s} className="badge badge-sm gap-1 bg-warn-bg font-semibold text-warn">
                        <X aria-hidden className="size-3" /> {t("немає: {v0}", { v0: SHOP_SPEC_LABEL[s].toLowerCase() })}
                      </span>
                    ))}
                    <span className="badge badge-sm bg-base-content/10 font-semibold text-base-content">{t("Ціни: {v0}", { v0: SHOP_PRICE_LABEL[mt.shop.priceLevel] })}</span>
                  </div>
                )}

                {!forClient && mt && mt.repairMinUsd != null && mt.repairMaxUsd != null && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-panel2 px-3 py-2.5">
                    <p className="text-sm">
                      {t("Ремонт за ставкою цього СТО:")} <b>{moneyRange(mt.repairMinUsd, mt.repairMaxUsd, m)}</b>
                      <span className="block text-[13px] text-muted">{t("Ставка {v0} / год замість {v1} у налаштуваннях компанії", { v0: fmtNum(mt.shop.rate ?? 0), v1: fmtNum(data.companyRate) })}</span>
                    </p>
                    {canApply && (
                      <Button variant="secondary" className="btn-sm" onClick={() => onApply(mt.repairMinUsd ?? 0, mt.repairMaxUsd ?? 0)}>
                        {t("Врахувати в розрахунку")}
                      </Button>
                    )}
                  </div>
                )}

                {q ? (
                  <div className="mt-3 rounded-lg border border-good/30 bg-good-bg px-3 py-2.5">
                    {!forClient && (
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-good">
                        <CircleCheck aria-hidden className="size-4" /> {t("СТО відповіло {v0}", { v0: fmtDateTime(q.at, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) })}
                      </p>
                    )}
                    <p className="mt-1 text-sm text-ink">
                      {forClient ? t("Ціна СТО:") : t("Ціна:")} <b>{quoteText(q, m)}</b>
                      {q.days > 0 && <span> · {t("{v0} робочих днів", { v0: fmtInt(q.days) })}</span>}
                    </p>
                    {q.comment && <p className="mt-1 whitespace-pre-line text-sm text-ink/90">«{q.comment}»</p>}
                    {!forClient && q.name && <p className="mt-1 text-[13px] text-muted">{q.name}</p>}
                    {!forClient && canApply && (
                      <Button variant="secondary" className="btn-sm mt-2" onClick={() => onApply(q.amountUsd, q.amountUsd)}>
                        {t("Врахувати {v0} у розрахунку", { v0: money(q.amountUsd, m) })}
                      </Button>
                    )}
                  </div>
                ) : (
                  !forClient &&
                  card.request && (
                    <p className="mt-3 flex items-center gap-1.5 text-[13px] text-muted">
                      <Clock aria-hidden className="size-3.5" />
                      {card.request.expired
                        ? t("Посилання надіслано {v0}, термін минув без відповіді", { v0: fmtDate(card.request.createdAt) })
                        : t("Посилання надіслано {v0}, чекаємо ціну до {v1}", { v0: fmtDate(card.request.createdAt), v1: fmtDate(card.request.expiresAt) })}
                    </p>
                  )
                )}

                {!forClient && (mt || phone) && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {canSend && mt && (
                      <Button className="btn-sm" onClick={() => void send(card)} disabled={busy !== ""}>
                        {busy === card.key ? <span className="loading loading-ring loading-xs" /> : <Send />}
                        {card.request ? t("Надіслати ще раз") : t("Надіслати в СТО")}
                      </Button>
                    )}
                    {phone && (
                      <a href={`tel:${phone}`} className="btn btn-sm border-base-300 bg-base-100">
                        <Phone /> {t("Подзвонити")}
                      </a>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {error && <p className="mt-3 text-sm text-bad">{error}</p>}
        {!forClient && data.skipped > 0 && (
          <p className="mt-3 text-[13px] text-muted">
            {t("Ще {v0} ваших СТО не підходять до цих пошкоджень.", { v0: fmtInt(data.skipped) })}{" "}
            {canSettings && (
              <Link href="/settings#shops" className="font-semibold text-accent-text hover:underline">
                {t("Усі СТО")}
              </Link>
            )}
          </p>
        )}
      </div>

      {sent && <SendToShopDialog shop={sent.card.snapshot} email={sent.email} url={sent.created.url} expiresAt={sent.created.request.expiresAt} car={car} onClose={() => setSent(null)} />}
    </section>
  );
}

export const hasPrintShops = (data: ReportShopsData | null | undefined) => Boolean(data && clientShopCards(data).length > 0);

export function ShopsPrint({ data, money: m, client }: { data: ReportShopsData; money: Money; client: boolean }) {
  const cards = clientShopCards(data);
  return (
    <ul className="space-y-1 text-sm">
        {cards.map((c) => {
          const q = c.request?.quote;
          return (
            <li key={c.key}>
              <b>{c.snapshot.name}</b>
              {[c.snapshot.city, c.snapshot.phone].filter(Boolean).map((v) => ` · ${v}`).join("")}
              {q && ` · ${t("ціна СТО {v0}", { v0: quoteText(q, m) })}${q.days > 0 ? `, ${t("{v0} робочих днів", { v0: fmtInt(q.days) })}` : ""}`}
              {!client && c.match?.repairMinUsd != null && c.match.repairMaxUsd != null && !q && ` · ${t("ремонт за ставкою СТО {v0}", { v0: moneyRange(c.match.repairMinUsd, c.match.repairMaxUsd, m) })}`}
            </li>
          );
        })}
    </ul>
  );
}
