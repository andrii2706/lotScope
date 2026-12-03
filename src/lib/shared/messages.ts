import { phoneDigits } from "./clients.ts";
import type { ContactChannel } from "@/types/clients";

export const MESSAGE_CHANNELS: ContactChannel[] = ["telegram", "viber", "whatsapp", "sms", "email", "instagram"];

export interface MessageTarget {
  phone: string;
  messenger: string;
  email: string;
}

export interface MessageLink {
  href: string;
  copy: boolean;
}

export function telegramHandle(messenger: string): string {
  return /^@?([A-Za-z][A-Za-z0-9_]{3,31})$/.exec(messenger.trim())?.[1] ?? "";
}

export function messageChannels(c: MessageTarget): ContactChannel[] {
  const digits = phoneDigits(c.phone).length >= 9;
  const handle = Boolean(telegramHandle(c.messenger));
  const mail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim());
  return MESSAGE_CHANNELS.filter((ch) => {
    if (ch === "telegram") return handle || digits;
    if (ch === "viber" || ch === "whatsapp" || ch === "sms") return digits;
    if (ch === "email") return mail;
    return true;
  });
}

export function messageLink(channel: ContactChannel, c: MessageTarget, text: string, subject = ""): MessageLink | null {
  const digits = phoneDigits(c.phone);
  const enc = encodeURIComponent(text);
  const handle = telegramHandle(c.messenger);
  switch (channel) {
    case "whatsapp":
      return digits.length >= 9 ? { href: `https://wa.me/${digits}?text=${enc}`, copy: false } : null;
    case "viber":
      return digits.length >= 9 ? { href: `viber://chat?number=%2B${digits}`, copy: true } : null;
    case "telegram":
      if (handle) return { href: `https://t.me/${handle}`, copy: true };
      return digits.length >= 9 ? { href: `https://t.me/+${digits}`, copy: true } : null;
    case "sms":
      return digits.length >= 9 ? { href: `sms:+${digits}?&body=${enc}`, copy: false } : null;
    case "email": {
      const to = c.email.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return null;
      const subj = subject ? `subject=${encodeURIComponent(subject)}&` : "";
      return { href: `mailto:${to}?${subj}body=${enc}`, copy: false };
    }
    case "instagram":
      return { href: "https://www.instagram.com/direct/inbox/", copy: true };
    default:
      return null;
  }
}
