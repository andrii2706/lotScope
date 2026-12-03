"use client";

import { Bell, BellOff, CheckCircle2, Download, LoaderCircle, Mail, Send, Smartphone } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button, Notice, PageHeader, confirmDialog, toast } from "@/components/ui";
import { api } from "@/lib/client/api";
import { useMe } from "@/lib/client/me";
import { currentPush, enablePush, pushSupported, useInstall } from "@/lib/client/pwa";
import { userMessage } from "@/lib/shared/errors";
import { t } from "@/lib/shared/i18n";
import { ROLE_LABEL } from "@/lib/shared/roles";
import type { NotifyPrefs, UserPrefs } from "@/types/prefs";

interface MeSettings {
  prefs: UserPrefs;
  telegram: { configured: boolean; linked: boolean; bot: string };
  push: { configured: boolean; publicKey: string; devices: number };
  email: { configured: boolean };
}

function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string; disabled?: boolean }) {
  return (
    <label className={`flex items-start justify-between gap-4 py-3 ${disabled ? "opacity-60" : ""}`}>
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      <input type="checkbox" role="switch" className="mt-1 size-5 shrink-0 accent-[var(--accent)]" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
        <span className="grid size-8 place-items-center rounded-lg bg-panel2 text-muted">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function MePage() {
  const me = useMe();
  const user = me.status === "ready" ? me.user : null;
  const [data, setData] = useState<MeSettings | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [pushOn, setPushOn] = useState(false);
  const install = useInstall();

  const load = () =>
    api<MeSettings>("/api/me/prefs")
      .then(setData)
      .catch((e: unknown) => setError(userMessage(e)));

  useEffect(() => {
    void load();
    void currentPush().then((s) => setPushOn(Boolean(s)));
  }, []);

  useEffect(() => {
    if (!data?.telegram.linked) {
      const onFocus = () => void load();
      window.addEventListener("focus", onFocus);
      return () => window.removeEventListener("focus", onFocus);
    }
  }, [data?.telegram.linked]);

  const setNotify = async (patch: Partial<NotifyPrefs>) => {
    if (!data) return;
    setData({ ...data, prefs: { ...data.prefs, notify: { ...data.prefs.notify, ...patch } } });
    try {
      await api("/api/me/prefs", { method: "PUT", body: { notify: patch } });
    } catch (e) {
      setError(userMessage(e));
    }
  };

  const linkTelegram = async () => {
    setBusy("tg");
    try {
      const { url } = await api<{ url: string }>("/api/me/telegram", { method: "POST", body: {} });
      window.open(url, "_blank", "noopener");
      toast({ title: t("Відкрийте Telegram і натисніть «Start»"), body: t("Після цього поверніться сюди: статус оновиться."), tone: "info" }, 8000);
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setBusy("");
    }
  };

  const unlinkTelegram = async () => {
    if (!(await confirmDialog({ title: t("Відключити Telegram?"), message: t("Бот перестане надсилати нагадування і зберігати переписку."), confirmLabel: t("Відключити"), tone: "danger" }))) return;
    await api("/api/me/telegram", { method: "DELETE" }).catch(() => null);
    void load();
  };

  const turnOnPush = async () => {
    if (!data?.push.publicKey) return;
    setBusy("push");
    try {
      const sub = await enablePush(data.push.publicKey);
      await api("/api/me/push", { method: "POST", body: { subscription: sub.toJSON() } });
      setPushOn(true);
      await api("/api/me/push", { method: "POST", body: { test: true } });
      void load();
    } catch (e) {
      setError(e instanceof Error && e.message === "denied" ? t("Браузер заборонив сповіщення. Дозвольте їх у налаштуваннях сайту і спробуйте ще раз.") : userMessage(e));
    } finally {
      setBusy("");
    }
  };

  const turnOffPush = async () => {
    const sub = await currentPush();
    if (sub) {
      await api("/api/me/push", { method: "DELETE", body: { endpoint: sub.endpoint } }).catch(() => null);
      await sub.unsubscribe().catch(() => false);
    }
    setPushOn(false);
    void load();
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title={t("Мій профіль")} description={user ? `${user.name} · ${user.email} · ${ROLE_LABEL[user.role]}` : undefined} />
      {error && (
        <div className="mb-5">
          <Notice tone="bad" title={t("Помилка")}>
            {error}
          </Notice>
        </div>
      )}
      {!data ? (
        <p className="text-sm text-muted">{t("Завантажую…")}</p>
      ) : (
        <div className="space-y-5">
          <Section icon={<Send className="size-4" />} title="Telegram">
            {!data.telegram.configured ? (
              <p className="text-sm text-muted">{t("Telegram-бот ще не налаштований для LotScope. Коли адміністратор його підключить, тут з'явиться кнопка.")}</p>
            ) : data.telegram.linked ? (
              <>
                <p className="flex items-center gap-2 text-sm font-semibold text-good">
                  <CheckCircle2 className="size-4" /> {t("Підключено до @{v0}", { v0: data.telegram.bot })}
                </p>
                <p className="mt-1 text-sm text-muted">{t("Пересилайте боту повідомлення й скриншоти з переписки з клієнтом: він запитає, до якого клієнта їх зберегти. Команда /today показує кроки на сьогодні.")}</p>
                <Toggle checked={data.prefs.notify.telegram} onChange={(v) => void setNotify({ telegram: v })} label={t("Сповіщення в Telegram")} hint={t("Ранкові нагадування і «звіт готовий»")} />
                <Button variant="secondary" onClick={() => void unlinkTelegram()}>
                  {t("Відключити Telegram")}
                </Button>
              </>
            ) : (
              <>
                <p className="mb-3 text-sm text-muted">{t("Бот нагадуватиме про клієнтів, повідомить, коли звіт готовий, і збереже переписку з клієнтом у його картку.")}</p>
                <Button onClick={() => void linkTelegram()} disabled={busy === "tg"}>
                  {busy === "tg" ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />} {t("Підключити Telegram")}
                </Button>
              </>
            )}
          </Section>

          <Section icon={<Bell className="size-4" />} title={t("Сповіщення на цьому пристрої")}>
            {!data.push.configured ? (
              <p className="text-sm text-muted">{t("Сповіщення в браузері ще не налаштовані для LotScope.")}</p>
            ) : !pushSupported() ? (
              <p className="text-sm text-muted">{t("Цей браузер не підтримує сповіщення. На iPhone спершу встановіть LotScope на екран «Додому».")}</p>
            ) : pushOn ? (
              <>
                <p className="flex items-center gap-2 text-sm font-semibold text-good">
                  <CheckCircle2 className="size-4" /> {t("Увімкнено")}
                </p>
                <Toggle checked={data.prefs.notify.push} onChange={(v) => void setNotify({ push: v })} label={t("Надсилати сповіщення")} hint={t("На всі пристрої, де ви їх увімкнули: {v0}", { v0: data.push.devices })} />
                <Button variant="secondary" onClick={() => void turnOffPush()}>
                  <BellOff className="size-4" /> {t("Вимкнути на цьому пристрої")}
                </Button>
              </>
            ) : (
              <>
                <p className="mb-3 text-sm text-muted">{t("Сповіщення прийдуть, навіть коли LotScope закритий: звіт готовий, ранкові кроки по клієнтах.")}</p>
                <Button onClick={() => void turnOnPush()} disabled={busy === "push"}>
                  {busy === "push" ? <LoaderCircle className="size-4 animate-spin" /> : <Bell className="size-4" />} {t("Увімкнути сповіщення")}
                </Button>
              </>
            )}
          </Section>

          <Section icon={<Mail className="size-4" />} title={t("Ранковий дайджест")}>
            <Toggle
              checked={data.prefs.notify.digest}
              onChange={(v) => void setNotify({ digest: v })}
              label={t("Кроки на день о 8:00")}
              hint={data.email.configured ? t("Листом, а також у Telegram і сповіщенням, якщо їх підключено") : t("У Telegram і сповіщенням, якщо їх підключено")}
            />
          </Section>

          <Section icon={<Smartphone className="size-4" />} title={t("Застосунок на телефоні")}>
            {install.installed ? (
              <p className="flex items-center gap-2 text-sm font-semibold text-good">
                <CheckCircle2 className="size-4" /> {t("LotScope встановлено")}
              </p>
            ) : (
              <>
                <p className="mb-3 text-sm text-muted">{t("Встановіть LotScope як застосунок: окрема іконка, повний екран і швидке фото лота з камери.")}</p>
                {install.canInstall ? (
                  <Button onClick={() => void install.install()}>
                    <Download className="size-4" /> {t("Встановити LotScope")}
                  </Button>
                ) : (
                  <p className="text-xs text-muted">{t("На iPhone: «Поділитися» → «На екран Додому». В Android і Chrome: меню браузера → «Встановити застосунок».")}</p>
                )}
              </>
            )}
          </Section>
        </div>
      )}
    </div>
  );
}
