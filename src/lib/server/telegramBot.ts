import { randomBytes } from "node:crypto";
import { audit, clientAudit } from "./audit.ts";
import { newId, userById } from "./auth.ts";
import { clientScope, clientScopeParams, clientScopeSql, findClient } from "./clients.ts";
import { query, tx } from "./db.ts";
import { isPortalCode, linkPortalTelegram, portalChatMarket, unlinkPortalTelegram } from "./portal.ts";
import { dueItems, endOfDayIn, tzOf } from "./reminders.ts";
import { guestAskLead, guestMessage, guestPay, guestStart, isGuestEnabled, type GuestSender } from "./guest.ts";
import { guestLang, GUEST_REF_RE } from "../shared/guest.ts";
import { botUsername, downloadFile, escapeHtml, sendMessage, tg, type InlineButton } from "./telegram.ts";
import { langOf, t, withLang } from "../shared/i18n.ts";
import type { CurrentUser } from "@/types/auth";

const LINK_TTL_MIN = 15;
const MAX_FILE_BYTES = 3 * 1024 * 1024;
const MAX_PENDING_FILES = 6;
const BATCH_MS = 90_000;

interface TgUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

type Defer = (fn: () => Promise<void>) => void;

interface TgMessage {
  message_id: number;
  from?: TgUser;
  chat: { id: number; type: string };
  text?: string;
  caption?: string;
  forward_origin?: { type: string; sender_user?: { first_name?: string; last_name?: string }; sender_user_name?: string; chat?: { title?: string } };
  forward_from?: { first_name?: string; last_name?: string };
  forward_sender_name?: string;
  photo?: { file_id: string; file_size?: number }[];
  document?: { file_id: string; file_name?: string; mime_type?: string; file_size?: number };
  contact?: { phone_number?: string; first_name?: string };
}

interface TgUpdate {
  message?: TgMessage;
  callback_query?: { id: string; from: TgUser; data?: string; message?: { message_id: number; chat: { id: number } } };
}

interface PendingFile {
  fileId: string;
  name: string;
  mediaType: string;
}

export async function createLinkCode(userId: string): Promise<{ code: string; url: string }> {
  const code = randomBytes(9).toString("base64url");
  await query("delete from telegram_links where user_id = $1 or expires_at < now()", [userId]);
  await query("insert into telegram_links (code, user_id, expires_at) values ($1, $2, now() + make_interval(mins => $3))", [code, userId, LINK_TTL_MIN]);
  return { code, url: `https://t.me/${botUsername()}?start=${code}` };
}

async function linkedUser(telegramId: number): Promise<CurrentUser | null> {
  const rows = await query<{ id: string }>("select id from users where telegram_id = $1 and active", [String(telegramId)]);
  return rows[0] ? userById(rows[0].id) : null;
}

const inLang = <T>(user: CurrentUser | null, fn: () => T): T => withLang(langOf(user?.market ?? "ua"), fn);

function senderOf(m: TgMessage): string {
  const o = m.forward_origin;
  const name =
    o?.sender_user ? [o.sender_user.first_name, o.sender_user.last_name].filter(Boolean).join(" ") : o?.sender_user_name ?? o?.chat?.title ?? (m.forward_from ? [m.forward_from.first_name, m.forward_from.last_name].filter(Boolean).join(" ") : m.forward_sender_name ?? "");
  return name.trim();
}

function filesOf(m: TgMessage): PendingFile[] {
  if (m.photo?.length) {
    const best = m.photo[m.photo.length - 1];
    return [{ fileId: best.file_id, name: `telegram-${m.message_id}.jpg`, mediaType: "image/jpeg" }];
  }
  const d = m.document;
  if (d && (d.mime_type === "application/pdf" || /^image\/(jpeg|png|webp)$/.test(d.mime_type ?? "")) && (d.file_size ?? 0) <= MAX_FILE_BYTES) {
    return [{ fileId: d.file_id, name: (d.file_name || `telegram-${m.message_id}`).slice(0, 120), mediaType: d.mime_type ?? "application/pdf" }];
  }
  return [];
}

async function clientButtons(user: CurrentUser): Promise<InlineButton[][]> {
  const rows = await query<{ id: string; name: string }>(
    `select c.id, c.name from clients c where c.company_id = $1 and c.status not in ('delivered', 'lost') and ${clientScopeSql("c", 2)}
      order by (c.owner_id = $5) desc, c.updated_at desc limit 8`,
    [user.companyId, ...clientScopeParams(clientScope(user)), user.id],
  );
  return [...rows.map((r) => [{ text: r.name.slice(0, 40), callback_data: `c:${r.id}` }]), [{ text: t("Скасувати"), callback_data: "x" }]];
}

async function handleStart(m: TgMessage, code: string) {
  const rows = await query<{ user_id: string }>("delete from telegram_links where code = $1 and expires_at > now() returning user_id", [code]);
  const user = rows[0] ? await userById(rows[0].user_id) : null;
  if (!user) {
    await sendMessage(m.chat.id, t("Посилання застаріло. Відкрийте «Мій профіль» у LotScope і натисніть «Підключити Telegram» ще раз."));
    return;
  }
  await query("update users set telegram_id = null where telegram_id = $1 and id <> $2", [String(m.chat.id), user.id]);
  await query("update users set telegram_id = $2 where id = $1", [user.id, String(m.chat.id)]);
  await audit(user, "telegram_link");
  await inLang(user, () =>
    sendMessage(
      m.chat.id,
      t("Готово, {v0}! Акаунт LotScope підключено.\n\nЩо вмію:\n• перешліть сюди повідомлення чи скриншот із переписки з клієнтом, і я збережу його в історію клієнта;\n• /today — кроки по клієнтах на сьогодні;\n• надсилаю нагадування й повідомлення, коли звіт готовий.\n\n/stop — відключити.", { v0: escapeHtml(user.name) }),
    ),
  );
}

async function handlePortalStart(m: TgMessage, code: string) {
  const linked = await linkPortalTelegram(code, String(m.chat.id));
  if (!linked) {
    await sendMessage(m.chat.id, t("Посилання застаріло. Відкрийте кабінет клієнта й натисніть «Отримувати в Telegram» ще раз."));
    return;
  }
  await withLang(langOf(linked.market === "pl" ? "pl" : "ua"), () =>
    sendMessage(m.chat.id, t("Готово! Сповіщення про ваше авто від «{v0}» приходитимуть сюди.\n\n/stop — вимкнути.", { v0: escapeHtml(linked.company) })),
  );
}

async function handleToday(m: TgMessage, user: CurrentUser) {
  const items = await dueItems(user.id, endOfDayIn(tzOf(user.market)), 15);
  const now = Date.now();
  const lines = items.map((i) => `${Date.parse(i.nextAt) < now ? "🔴" : "•"} <b>${escapeHtml(i.clientName)}</b>: ${escapeHtml(i.nextStep || t("наступний крок"))}`);
  await sendMessage(m.chat.id, items.length ? `${t("Кроки на сьогодні:")}\n${lines.join("\n")}` : t("На сьогодні запланованих кроків немає."));
}

async function handleIncoming(m: TgMessage, user: CurrentUser) {
  const text = (m.text ?? m.caption ?? "").trim();
  const from = senderOf(m);
  const line = [from ? `${from}:` : "", text].filter(Boolean).join(" ");
  const files = filesOf(m);
  if (!line && files.length === 0) {
    await sendMessage(m.chat.id, t("Надішліть текст, фото чи PDF, і я збережу їх у картку клієнта."));
    return;
  }
  const key = String(m.chat.id);
  const existing = await query<{ body: string; files: PendingFile[]; fresh: boolean }>(
    "select body, files, created_at > now() - make_interval(secs => $2) as fresh from telegram_pending where telegram_id = $1",
    [key, BATCH_MS / 1000],
  );
  const prev = existing[0];
  if (prev?.fresh) {
    await query("update telegram_pending set body = $2, files = $3::jsonb where telegram_id = $1", [
      key,
      [prev.body, line].filter(Boolean).join("\n").slice(0, 4000),
      JSON.stringify([...prev.files, ...files].slice(0, MAX_PENDING_FILES)),
    ]);
    return;
  }
  await query(
    `insert into telegram_pending (telegram_id, user_id, body, files, created_at) values ($1, $2, $3, $4::jsonb, now())
     on conflict (telegram_id) do update set user_id = excluded.user_id, body = excluded.body, files = excluded.files, created_at = now()`,
    [key, user.id, line.slice(0, 4000), JSON.stringify(files)],
  );
  const buttons = await clientButtons(user);
  await sendMessage(m.chat.id, buttons.length > 1 ? t("До якого клієнта зберегти?") : t("У вас ще немає клієнтів у роботі. Додайте клієнта в LotScope, і перешліть повідомлення ще раз."), buttons.length > 1 ? buttons : undefined);
}

const senderFrom = (from: TgUser | undefined, chatId: number): GuestSender => ({
  chatId,
  username: from?.username ?? "",
  name: [from?.first_name, from?.last_name].filter(Boolean).join(" "),
  lang: guestLang(from?.language_code),
});

async function handleGuestCallback(cb: NonNullable<TgUpdate["callback_query"]>, chatId: number) {
  const sender = senderFrom(cb.from, chatId);
  const data = cb.data ?? "";
  if (data === "gd") {
    await tg("answerCallbackQuery", { callback_query_id: cb.id });
    await guestAskLead(sender);
    return;
  }
  const answer = await guestPay(sender, data.slice(3, 40));
  await tg("answerCallbackQuery", { callback_query_id: cb.id, text: answer });
}

async function handleCallback(cb: NonNullable<TgUpdate["callback_query"]>) {
  const chatId = cb.message?.chat.id ?? cb.from.id;
  if (cb.data === "gd" || (cb.data ?? "").startsWith("gp:")) return handleGuestCallback(cb, chatId);
  const user = await linkedUser(cb.from.id);
  const done = (text: string) =>
    Promise.all([
      tg("answerCallbackQuery", { callback_query_id: cb.id }),
      cb.message ? tg("editMessageText", { chat_id: chatId, message_id: cb.message.message_id, text, parse_mode: "HTML" }) : sendMessage(chatId, text),
    ]);
  if (!user) return done(t("Акаунт не підключено."));
  await inLang(user, async () => {
    if (cb.data === "x") {
      await query("delete from telegram_pending where telegram_id = $1", [String(chatId)]);
      return done(t("Скасовано."));
    }
    const clientId = (cb.data ?? "").startsWith("c:") ? (cb.data ?? "").slice(2, 42) : "";
    const client = clientId ? await findClient(user, clientId) : null;
    const pending = (await query<{ body: string; files: PendingFile[] }>("delete from telegram_pending where telegram_id = $1 and user_id = $2 returning body, files", [String(chatId), user.id]))[0];
    if (!client) return done(t("Клієнта не знайдено."));
    if (!pending) return done(t("Повідомлення вже збережено або скасовано."));
    const eventId = newId();
    const stored: string[] = [];
    const loaded: { name: string; mediaType: string; data: string }[] = [];
    for (const f of pending.files) {
      const buf = await downloadFile(f.fileId, MAX_FILE_BYTES);
      if (buf) loaded.push({ name: f.name, mediaType: f.mediaType, data: buf.toString("base64") });
    }
    await tx(async (c) => {
      await c.query(
        `insert into client_events (id, client_id, company_id, user_id, author, kind, body, happened_at) values ($1, $2, $3, $4, $5, 'telegram', $6, now())`,
        [eventId, client.id, user.companyId, user.id, user.name, pending.body || t("Файли з Telegram")],
      );
      for (const f of loaded) {
        await c.query("insert into client_files (id, client_id, event_id, name, media_type, data) values ($1, $2, $3, $4, $5, $6)", [newId(), client.id, eventId, f.name, f.mediaType, f.data]);
        stored.push(f.name);
      }
      await c.query("update clients set updated_at = now() where id = $1", [client.id]);
    });
    await audit(user, "client_contact", client.name, "Telegram", undefined, clientAudit(client.id, [{ field: "contact", from: "", to: "telegram" }, { field: "text", from: "", to: (pending.body || "").slice(0, 400) }, ...stored.map((f) => ({ field: "file", from: "", to: f }))]));
    return done(t("Збережено в історію клієнта <b>{v0}</b>{v1}.", { v0: escapeHtml(client.name), v1: stored.length ? t(" разом із файлами: {v0}", { v0: stored.length }) : "" }));
  });
}

export async function handleUpdate(update: TgUpdate, defer: Defer = (fn) => void fn()): Promise<void> {
  if (update.callback_query) return void (await handleCallback(update.callback_query));
  const m = update.message;
  if (!m || m.chat.type !== "private") return;
  const text = (m.text ?? "").trim();
  const start = /^\/start(?:\s+([A-Za-z0-9_-]{3,40}))?$/.exec(text);
  if (start?.[1] && GUEST_REF_RE.test(start[1])) return guestStart(senderFrom(m.from, m.chat.id), start[1]);
  if (start?.[1]) return isPortalCode(start[1]) ? handlePortalStart(m, start[1]) : handleStart(m, start[1]);
  const user = await linkedUser(m.chat.id);
  const portalMarket = user ? null : await portalChatMarket(String(m.chat.id));
  if (portalMarket) {
    if (text === "/stop") await unlinkPortalTelegram(String(m.chat.id));
    await withLang(langOf(portalMarket === "pl" ? "pl" : "ua"), () =>
      sendMessage(m.chat.id, text === "/stop" ? t("Сповіщення про авто вимкнено.") : t("Сюди приходять сповіщення про ваше авто. Із питаннями пишіть менеджеру. /stop — вимкнути сповіщення.")),
    );
    return;
  }
  if (!user) {
    if (await isGuestEnabled()) {
      const sender = senderFrom(m.from, m.chat.id);
      if (text === "/start" || text === "/help") return guestStart(sender, undefined);
      if (text === "/demo") return guestAskLead(sender);
      return guestMessage(sender, text || (m.caption ?? ""), m.contact?.phone_number, defer);
    }
    await sendMessage(m.chat.id, t("Це бот LotScope. Щоб підключити акаунт, відкрийте «Мій профіль» у LotScope і натисніть «Підключити Telegram»."));
    return;
  }
  await inLang(user, async () => {
    if (text === "/stop") {
      await query("update users set telegram_id = null where id = $1", [user.id]);
      await sendMessage(m.chat.id, t("Telegram відключено від LotScope."));
    } else if (text === "/today") await handleToday(m, user);
    else if (text === "/start" || text === "/help") await sendMessage(m.chat.id, t("Перешліть сюди повідомлення від клієнта або скриншот, і я збережу його в картку клієнта. /today — кроки на сьогодні."));
    else await handleIncoming(m, user);
  });
}
