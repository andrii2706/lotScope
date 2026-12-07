import { AtSign, Camera, Mail, MessageCircle, MessageSquareText, Phone, PhoneMissed, RefreshCw, Send, StickyNote, Users } from "lucide-react";
import type { ClientEventKind, ContactChannel } from "@/types/clients";

export const KIND_ICON: Record<ClientEventKind, typeof Phone> = {
  call: Phone,
  missed: PhoneMissed,
  telegram: Send,
  viber: MessageCircle,
  whatsapp: MessageCircle,
  instagram: Camera,
  sms: MessageSquareText,
  email: Mail,
  meeting: Users,
  note: StickyNote,
  status: RefreshCw,
};

export const CHANNEL_ICON: Record<ContactChannel, typeof Phone> = {
  phone: Phone,
  viber: MessageCircle,
  telegram: Send,
  whatsapp: MessageCircle,
  instagram: Camera,
  sms: MessageSquareText,
  email: AtSign,
};
