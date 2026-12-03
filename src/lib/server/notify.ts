import { query } from "./db.ts";
import { sendPush } from "./push.ts";
import { escapeHtml, sendMessage } from "./telegram.ts";
import { normalizePrefs } from "../shared/prefs.ts";

export interface Notice {
  title: string;
  body: string;
  url: string;
}

const absolute = (url: string) => `${(process.env.APP_URL || "").replace(/\/+$/, "")}${url}`;

export async function notifyUser(userId: string, notice: Notice): Promise<void> {
  const rows = await query<{ telegram_id: string | null; prefs: unknown }>("select telegram_id, prefs from users where id = $1 and active", [userId]);
  const row = rows[0];
  if (!row) return;
  const prefs = normalizePrefs(row.prefs);
  const link = absolute(notice.url);
  await Promise.allSettled([
    prefs.notify.telegram && row.telegram_id
      ? sendMessage(row.telegram_id, `<b>${escapeHtml(notice.title)}</b>\n${escapeHtml(notice.body)}${link.startsWith("http") ? `\n${escapeHtml(link)}` : ""}`)
      : null,
    prefs.notify.push ? sendPush(userId, notice) : null,
  ]);
}
