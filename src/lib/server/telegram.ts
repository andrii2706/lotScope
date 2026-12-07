const API = () => (process.env.TELEGRAM_API_URL || "https://api.telegram.org").replace(/\/+$/, "");
const token = () => (process.env.TELEGRAM_BOT_TOKEN || "").trim();

export const telegramConfigured = () => Boolean(token());
export const botUsername = () => (process.env.TELEGRAM_BOT_USERNAME || "").trim().replace(/^@/, "");
export const webhookSecret = () => (process.env.TELEGRAM_WEBHOOK_SECRET || "").trim();

export interface InlineButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export async function tg<T = unknown>(method: string, payload: Record<string, unknown>): Promise<T | null> {
  if (!telegramConfigured()) return null;
  try {
    const res = await fetch(`${API()}/bot${token()}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; result?: T; description?: string } | null;
    if (!res.ok || !data?.ok) {
      console.error(`[telegram] ${method} -> ${res.status} ${data?.description ?? ""}`);
      return null;
    }
    return data.result ?? null;
  } catch (error) {
    console.error(`[telegram] ${method}`, error instanceof Error ? error.message : error);
    return null;
  }
}

export const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function sendMessage(chatId: string | number, html: string, buttons?: InlineButton[][]) {
  return tg<{ message_id: number }>("sendMessage", {
    chat_id: chatId,
    text: html.slice(0, 4000),
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
  });
}

export async function downloadFile(fileId: string, maxBytes: number): Promise<Buffer | null> {
  const file = await tg<{ file_path?: string; file_size?: number }>("getFile", { file_id: fileId });
  if (!file?.file_path || (file.file_size ?? 0) > maxBytes) return null;
  try {
    const res = await fetch(`${API()}/file/bot${token()}/${file.file_path}`, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length <= maxBytes ? buf : null;
  } catch {
    return null;
  }
}
