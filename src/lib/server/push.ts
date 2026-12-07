import webpush from "web-push";
import { query } from "./db.ts";

const publicKey = () => (process.env.VAPID_PUBLIC_KEY || "").trim();
const privateKey = () => (process.env.VAPID_PRIVATE_KEY || "").trim();
const subject = () => (process.env.VAPID_SUBJECT || process.env.APP_URL || "mailto:support@lotscope.app").trim();

export const pushConfigured = () => Boolean(publicKey() && privateKey());
export const vapidPublicKey = () => publicKey();

let ready = false;
function setup() {
  if (ready || !pushConfigured()) return;
  webpush.setVapidDetails(subject().startsWith("http") || subject().startsWith("mailto:") ? subject() : `mailto:${subject()}`, publicKey(), privateKey());
  ready = true;
}

export interface PushPayload {
  title: string;
  body: string;
  url: string;
}

export async function sendPush(userId: string, payload: PushPayload): Promise<number> {
  if (!pushConfigured()) return 0;
  setup();
  const subs = await query<{ endpoint: string; keys: { p256dh: string; auth: string } }>("select endpoint, keys from push_subscriptions where user_id = $1", [userId]);
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(payload), { TTL: 3600 });
      sent += 1;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await query("delete from push_subscriptions where endpoint = $1", [s.endpoint]);
      else console.error("[push]", status ?? "", error instanceof Error ? error.message : error);
    }
  }
  return sent;
}
