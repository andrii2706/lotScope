"use client";

import { BellRing, Send, UserRoundX } from "lucide-react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { PortalJourney } from "@/components/portal/PortalJourney";
import { PortalOfferCard } from "@/components/portal/PortalOfferCard";
import { PortalStage } from "@/components/portal/PortalStage";
import { PoweredBy } from "@/components/report/PoweredBy";
import { Lightbox } from "@/components/ui/Lightbox";
import { PageLoader } from "@/components/ui/Loader";
import { accentInk, accentText } from "@/lib/shared/color";
import { responseMessage, userMessage } from "@/lib/shared/errors";
import { langOf, setLang, t } from "@/lib/shared/i18n";
import { PORTAL_STATUSES_WITH_JOURNEY } from "@/lib/shared/portal";
import type { OfferDecision, PublicPortal } from "@/types/portal";

type State = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; portal: PublicPortal };

export default function ClientPortalPage() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<State>({ status: "loading" });
  const [photo, setPhoto] = useState<string | null>(null);
  const [tgBusy, setTgBusy] = useState(false);
  const [tgError, setTgError] = useState("");
  const url = `/api/public/portal/${encodeURIComponent(token)}`;

  const load = useCallback(
    async (count: boolean) => {
      try {
        const r = await fetch(`${url}${count ? "?view=1" : ""}`, { cache: "no-store" });
        const data = (await r.json().catch(() => null)) as { portal?: PublicPortal; error?: string } | null;
        if (r.ok && data?.portal) {
          setLang(langOf(data.portal.company.market));
          document.title = `${t("Кабінет клієнта")} · ${data.portal.company.name || "LotScope"}`;
          setState({ status: "ready", portal: data.portal });
        } else setState({ status: "error", message: responseMessage(url, r.status, data, t("Посилання більше не діє. Попросіть менеджера надіслати нове.")) });
      } catch (e) {
        setState({ status: "error", message: userMessage(e, t("Не вдалося відкрити кабінет. Перевірте інтернет і оновіть сторінку.")) });
      }
    },
    [url],
  );

  useEffect(() => {
    const counted = (() => {
      try {
        const key = `lotscope.portal.${token}`;
        if (sessionStorage.getItem(key)) return true;
        sessionStorage.setItem(key, "1");
      } catch {}
      return false;
    })();
    const timer = setTimeout(() => void load(!counted), 0);
    return () => clearTimeout(timer);
  }, [token, load]);

  const decide = async (reportId: string, bidUsd: number, decision: OfferDecision): Promise<string | null> => {
    try {
      const r = await fetch(`${url}/decision`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reportId, decision, bidUsd }) });
      const data = (await r.json().catch(() => null)) as { error?: string } | null;
      if (r.status === 409) void load(false);
      if (!r.ok) return responseMessage(`${url}/decision`, r.status, data, t("Не вдалося зберегти рішення. Спробуйте ще раз."));
      await load(false);
      return null;
    } catch (e) {
      return userMessage(e, t("Не вдалося зберегти рішення. Спробуйте ще раз."));
    }
  };

  const connectTelegram = async () => {
    setTgBusy(true);
    setTgError("");
    try {
      const r = await fetch(`${url}/telegram`, { method: "POST" });
      const data = (await r.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (r.ok && data?.url) window.location.href = data.url;
      else setTgError(responseMessage(`${url}/telegram`, r.status, data, t("Сповіщення в Telegram зараз недоступні.")));
    } catch (e) {
      setTgError(userMessage(e));
    } finally {
      setTgBusy(false);
    }
  };

  if (state.status === "loading") return <main className="app-bg min-h-screen"><PageLoader label={t("Завантажую кабінет…")} /></main>;
  if (state.status === "error") {
    return (
      <main className="app-bg grid min-h-screen place-items-center px-4">
        <div className="card max-w-md p-8 text-center">
          <span className="mx-auto mb-4 grid size-12 place-items-center rounded-xl bg-panel2 text-muted">
            <UserRoundX className="size-6" />
          </span>
          <h1 className="text-xl font-semibold">{t("Кабінет недоступний")}</h1>
          <p className="mt-2 text-sm text-muted">{state.message}</p>
        </div>
      </main>
    );
  }

  const p = state.portal;
  const style = { "--accent": p.company.accent, "--accent-ink": accentInk(p.company.accent), "--accent-text": accentText(p.company.accent, "light") } as CSSProperties;
  const showJourney = PORTAL_STATUSES_WITH_JOURNEY.includes(p.client.status) || p.journey.length > 0;
  const contact = [p.company.contact, p.manager ? t("{v0}, ваш менеджер", { v0: p.manager }) : ""].filter(Boolean).join(" · ");

  return (
    <div style={style} className="app-bg flex min-h-screen flex-col">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[640px] items-center gap-3 px-4 py-3.5">
          {p.company.logo ? (
            <img src={p.company.logo} alt="" className="h-10 w-auto max-w-32 object-contain" />
          ) : (
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-lg font-bold text-accent-ink">{(p.company.name.trim().charAt(0) || "L").toUpperCase()}</span>
          )}
          <div className="min-w-0">
            <p className="truncate font-bold">{p.company.name || "LotScope"}</p>
            {contact && <p className="truncate text-xs text-muted">{contact}</p>}
          </div>
        </div>
      </header>

      {photo && <Lightbox images={[photo]} index={0} onClose={() => setPhoto(null)} onIndex={() => undefined} />}

      <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col gap-3.5 px-4 pb-10 pt-4">
        <div>
          <p className="text-[13px] text-muted">{t("Кабінет клієнта")}</p>
          <h1 className="mt-0.5 text-[26px] font-extrabold tracking-[-0.02em]">{p.client.firstName ? t("{v0}, вітаємо", { v0: p.client.firstName }) : t("Вітаємо")}</h1>
        </div>

        <PortalStage status={p.client.status} />

        {showJourney && <PortalJourney car={p.car} entries={p.journey} onPhoto={setPhoto} />}

        {p.offers.length > 0 && (
          <section className="card p-4 sm:p-5">
            <h2 className="text-[17px] font-bold">{t("Запропоновані авто")}</h2>
            <p className="mt-1 text-[13px] text-muted">{t("Погодьте ставку, і менеджер торгуватиметься не вище цієї суми.")}</p>
            <div className="mt-3 flex flex-col gap-3">
              {p.offers.map((o) => (
                <PortalOfferCard key={o.id} offer={o} money={p.money} onDecide={(d) => decide(o.id, o.bidUsd, d)} />
              ))}
            </div>
          </section>
        )}

        {(p.telegram.available || p.client.email) && (
          <section className="card flex flex-col gap-2.5 p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-[17px] font-bold">
              <BellRing className="size-4 text-muted" /> {t("Сповіщення")}
            </h2>
            <p className="text-[13px] text-muted">{t("Надсилаємо, коли авто переходить на новий етап.")}</p>
            {p.telegram.available &&
              (p.telegram.linked ? (
                <p className="text-sm font-semibold text-good">{t("Сповіщення в Telegram підключено.")}</p>
              ) : (
                <button type="button" disabled={tgBusy} onClick={() => void connectTelegram()} className="btn btn-primary min-h-11">
                  {tgBusy ? <span className="loading loading-ring loading-sm" /> : <Send className="size-4" />} {t("Отримувати в Telegram")}
                </button>
              ))}
            {tgError && (
              <p role="alert" className="text-sm text-bad">
                {tgError}
              </p>
            )}
            {p.client.email && <p className="text-xs text-muted">{t("Листи йдуть на {v0}", { v0: p.client.email })}</p>}
          </section>
        )}
      </main>

      {p.company.poweredBy && (
        <footer className="pb-6 text-center">
          <PoweredBy refCode={p.company.refCode} pl={p.company.market === "pl"} />
        </footer>
      )}
    </div>
  );
}
