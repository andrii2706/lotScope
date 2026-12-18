import { query } from "./db.ts";
import { listEmail, mailConfigured, sendMail } from "./mail.ts";
import { sendPush } from "./push.ts";
import { awaitingActual } from "./accuracy.ts";
import { dueItems, endOfDayIn, tzOf, unseenMatches } from "./reminders.ts";
import { escapeHtml, sendMessage } from "./telegram.ts";
import { normalizePrefs } from "../shared/prefs.ts";
import { REVIEW_STALE_HOURS } from "../shared/review.ts";
import { fmtTime, langOf, t, withLang } from "../shared/i18n.ts";

const appUrl = () => (process.env.APP_URL || "").replace(/\/+$/, "");

interface DigestUser {
  id: string;
  email: string;
  name: string;
  role: string;
  telegram_id: string | null;
  prefs: unknown;
  market: string | null;
  company_id: string;
  team_id: string | null;
}

async function recipients(roles: string[]): Promise<DigestUser[]> {
  return query<DigestUser>(
    `select u.id, u.email, u.name, u.role, u.telegram_id, u.prefs, c.settings->>'market' as market, u.company_id, u.team_id
       from users u join companies c on c.id = u.company_id
      where u.active and not c.suspended and u.role = any($1) and u.email not like '%@lotscope.demo'`,
    [roles],
  );
}

export async function morningDigest(): Promise<{ users: number; sent: number }> {
  let sent = 0;
  const users = await recipients(["manager", "lead", "user", "admin"]);
  for (const u of users) {
    const prefs = normalizePrefs(u.prefs);
    if (!prefs.notify.digest) continue;
    const tz = tzOf(u.market);
    const items = await dueItems(u.id, endOfDayIn(tz), 20);
    const matches = await unseenMatches(u.id);
    const unapproved = await staleReviews(u.id);
    const awaiting = await awaitingActual(u.company_id, { userId: u.id }, 10);
    if (!items.length && !matches && !unapproved && !awaiting.length) continue;
    const lang = langOf(u.market);
    await withLang(lang, async () => {
      const now = Date.now();
      const lines = items.map((i) => `${Date.parse(i.nextAt) < now ? t("прострочено") : fmtTime(i.nextAt, { hour: "2-digit", minute: "2-digit", timeZone: tz })} · ${i.clientName}: ${i.nextStep || t("наступний крок")}`);
      if (matches) lines.push(t("Нових лотів під запити клієнтів: {v0}", { v0: matches }));
      if (unapproved) lines.push(t("Звітів без погодження понад 24 год: {v0}", { v0: unapproved }));
      for (const a of awaiting) lines.push(t("Внесіть фактичний ремонт: {v0} (куплено {v1} дн. тому)", { v0: a.title, v1: a.days }));
      const title = items.length ? t("Кроків по клієнтах на сьогодні: {v0}", { v0: items.length }) : matches ? t("Нові лоти під запити клієнтів") : unapproved ? t("Звіти чекають погодження експерта") : t("Внесіть фактичну вартість ремонту");
      const toClients = Boolean(items.length || matches);
      const path = toClients ? "/clients" : unapproved ? "/history" : `/report/${awaiting[0]?.reportId ?? ""}`;
      const link = `${appUrl()}${path}`;
      const intro = toClients ? t("Доброго ранку, {v0}! Ось що заплановано на сьогодні.", { v0: u.name }) : unapproved ? t("Доброго ранку, {v0}! Ці звіти досі чекають погодження експерта.", { v0: u.name }) : t("Доброго ранку, {v0}! Внесіть, скільки насправді коштував ремонт цих авто.", { v0: u.name });
      const button = toClients ? t("Відкрити клієнтів") : unapproved ? t("Відкрити звіти") : t("Відкрити звіт");
      const jobs: Promise<unknown>[] = [];
      if (mailConfigured() && u.email) jobs.push(sendMail({ to: u.email, ...listEmail({ lang, subject: `LotScope: ${title}`, intro, items: lines, button, link }) }));
      if (prefs.notify.telegram && u.telegram_id) jobs.push(sendMessage(u.telegram_id, `<b>${escapeHtml(title)}</b>\n${lines.map((l) => `• ${escapeHtml(l)}`).join("\n")}`));
      if (prefs.notify.push) jobs.push(sendPush(u.id, { title, body: lines.slice(0, 3).join("\n"), url: path }));
      await Promise.allSettled(jobs);
    });
    sent += 1;
  }
  const experts = await expertDigest();
  return { users: users.length + experts.users, sent: sent + experts.sent };
}

async function staleReviews(userId: string): Promise<number> {
  const rows = await query<{ n: number }>(
    `select count(*)::int as n from reports
      where body->'review'->>'requestedById' = $1 and body->'review'->>'status' = 'requested'
        and (body->'review'->>'requestedAt')::timestamptz < now() - make_interval(hours => $2)`,
    [userId, REVIEW_STALE_HOURS],
  );
  return rows[0]?.n ?? 0;
}

async function expertDigest(): Promise<{ users: number; sent: number }> {
  let sent = 0;
  const experts = await recipients(["expert"]);
  for (const u of experts) {
    const prefs = normalizePrefs(u.prefs);
    if (!prefs.notify.digest) continue;
    const waiting = await query<{ title: string; requested_by: string; hours: number }>(
      `select r.title, coalesce(r.body->'review'->>'requestedBy', '') as requested_by,
              floor(extract(epoch from now() - (r.body->'review'->>'requestedAt')::timestamptz) / 3600)::int as hours
         from reports r
        where r.company_id = $1 and r.body->'review'->>'status' = 'requested' and r.body->'review'->'external' = 'null'::jsonb
        order by r.body->'review'->>'requestedAt' limit 20`,
      [u.company_id],
    );
    if (!waiting.length) continue;
    const total = (await query<{ n: number }>("select count(*)::int as n from reports where company_id = $1 and body->'review'->>'status' = 'requested' and body->'review'->'external' = 'null'::jsonb", [u.company_id]))[0]?.n ?? waiting.length;
    const lang = langOf(u.market);
    await withLang(lang, async () => {
      const lines = waiting.map((w) => t("{v0} · надіслав {v1} · чекає {v2} год{v3}", { v0: w.title, v1: w.requested_by, v2: w.hours, v3: w.hours >= REVIEW_STALE_HOURS ? t(" · понад 24 год") : "" }));
      const title = t("Звітів чекають погодження: {v0}", { v0: total });
      const link = `${appUrl()}/expert`;
      const jobs: Promise<unknown>[] = [];
      if (mailConfigured() && u.email) jobs.push(sendMail({ to: u.email, ...listEmail({ lang, subject: `LotScope: ${title}`, intro: t("Доброго ранку, {v0}! Ці звіти чекають вашого погодження.", { v0: u.name }), items: lines, button: t("Відкрити чергу"), link }) }));
      if (prefs.notify.telegram && u.telegram_id) jobs.push(sendMessage(u.telegram_id, `<b>${escapeHtml(title)}</b>\n${lines.map((l) => `• ${escapeHtml(l)}`).join("\n")}`));
      if (prefs.notify.push) jobs.push(sendPush(u.id, { title, body: lines.slice(0, 3).join("\n"), url: "/expert" }));
      await Promise.allSettled(jobs);
    });
    sent += 1;
  }
  return { users: experts.length, sent };
}

interface WeekRow {
  id: string;
  name: string;
  analyses: number;
  contacts: number;
  deals: number;
  overdue: number;
}

export async function weeklyReport(): Promise<{ sent: number }> {
  if (!mailConfigured()) return { sent: 0 };
  let sent = 0;
  for (const boss of await recipients(["admin", "lead"])) {
    const team = boss.role === "lead" ? (boss.team_id ?? "") : null;
    const rows = await query<WeekRow>(
      `select u.id, u.name,
              (select count(*)::int from audit_log a where a.user_id = u.id and a.action = 'analyze' and a.created_at > now() - interval '7 days') as analyses,
              (select count(*)::int from client_events e where e.user_id = u.id and e.kind <> 'status' and e.happened_at > now() - interval '7 days') as contacts,
              (select count(*)::int from client_events e join clients c on c.id = e.client_id where c.owner_id = u.id and e.kind = 'status' and e.body = 'bought' and e.happened_at > now() - interval '7 days') as deals,
              (select count(*)::int from client_events e join clients c on c.id = e.client_id where c.owner_id = u.id and not e.next_done and e.next_at < now()) as overdue
         from users u where u.company_id = $1 and u.active and u.role in ('manager', 'lead', 'user') and ($2::text is null or u.team_id = $2)
        order by u.name`,
      [boss.company_id, team],
    );
    if (!rows.length) continue;
    const lang = langOf(boss.market);
    const mail = withLang(lang, () => {
      const total = rows.reduce((s, r) => ({ a: s.a + r.analyses, c: s.c + r.contacts, d: s.d + r.deals }), { a: 0, c: 0, d: 0 });
      const lines = rows.map((r) => t("{v0}: аналізів {v1}, контактів {v2}, угод {v3}{v4}", { v0: r.name, v1: r.analyses, v2: r.contacts, v3: r.deals, v4: r.overdue ? t(", прострочених кроків {v0}", { v0: r.overdue }) : "" }));
      return listEmail({
        lang,
        subject: t("LotScope: підсумки тижня"),
        intro: t("{v0}, підсумки команди за 7 днів: аналізів {v1}, контактів з клієнтами {v2}, угод {v3}.", { v0: boss.name, v1: total.a, v2: total.c, v3: total.d }),
        items: lines,
        button: t("Відкрити ефективність"),
        link: `${appUrl()}/activity`,
      });
    });
    if (await sendMail({ to: boss.email, ...mail })) sent += 1;
  }
  return { sent };
}
