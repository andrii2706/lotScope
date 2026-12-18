import { L } from "./i18n.ts";
export const ACTION_LABEL: Record<string, string> = L({
  login: "Вхід в акаунт",
  password_reset_request: "Запит на скидання пароля",
  password_reset: "Пароль змінено через лист",
  login_failed: "Невдала спроба входу",
  logout: "Вихід",
  register: "Реєстрація",
  analyze: "Аналіз лота",
  unlock: "Відкрито лот",
  parts_search: "Пошук цін запчастин",
  report_save: "Звіт збережено",
  report_file: "Додано файл історії",
  report_delete: "Звіт видалено",
  report_pdf: "Сформовано PDF",
  report_review: "Експертний висновок",
  review_request: "Звіт надіслано експерту на погодження",
  review_approve: "Оцінку погоджено експертом",
  review_cancel: "Запит на погодження скасовано",
  review_override: "Звіт віддано клієнту без погодження",
  shop_add: "Додано СТО",
  shop_edit: "СТО змінено",
  shop_delete: "СТО видалено",
  shop_request: "Звіт надіслано в СТО",
  shop_quote: "СТО надіслало ціну ремонту",
  lesson: "Поправка експерта",
  invite_create: "Створено запрошення",
  invite_cancel: "Запрошення скасовано",
  invite_accept: "Запрошення прийнято",
  user_role: "Змінено роль",
  user_active: "Змінено доступ користувача",
  user_delete: "Користувача видалено",
  settings: "Змінено налаштування компанії",
  company_create: "Створено компанію",
  company_rename: "Компанію перейменовано",
  company_suspend: "Доступ компанії призупинено",
  company_resume: "Доступ компанії відновлено",
  company_delete: "Компанію видалено",
  company_badge: "Змінено бейдж «Зроблено в LotScope»",
  company_ref: "Змінено код компанії в посиланнях",
  seats: "Змінено кількість місць",
  team_create: "Створено команду",
  team_rename: "Перейменовано команду",
  team_delete: "Видалено команду",
  user_team: "Змінено команду",
  credits: "Нараховано аналізи",
  invoice_create: "Створено рахунок",
  invoice_paid: "Оплату за рахунком підтверджено",
  invoice_cancel: "Рахунок скасовано",
  payment: "Оплата карткою",
  client_create: "Додано клієнта",
  client_update: "Змінено дані клієнта",
  client_status: "Змінено статус клієнта",
  client_owner: "Клієнта передано іншому менеджеру",
  client_delete: "Клієнта видалено",
  client_contact: "Контакт із клієнтом",
  client_step: "Змінено наступний крок",
  client_file: "Додано файл клієнта",
  report_client: "Звіт прив'язано до клієнта",
  client_deal: "Клієнт купив авто",
  client_lost: "Клієнт відмовився",
  client_portal: "Кабінет клієнта",
  client_offer: "Ставку надіслано клієнту на погодження",
  client_journey: "Оновлено шлях авто",
  report_share: "Створено посилання для клієнта",
  report_unshare: "Посилання для клієнта вимкнено",
  report_actual: "Внесено фактичну вартість ремонту",
  analyze_failed: "Аналіз не вдався",
  telegram_link: "Підключено Telegram",
  goals: "Змінено цілі",
  demo_seed: "Створено демо-компанію",
  accuracy_export: "Експортовано бенчмарк точності",
  billing_checkout: "Розпочато оплату",
  billing_paid: "Платіж зараховано вручну",
  billing_cancel: "Платіж скасовано",
  billing_prices: "Змінено ціни",
  billing_remind: "Нагадування про оплату",
  company_billing: "Змінено тариф компанії",
  company_credits: "Додано аналізи компанії",
  guest_report: "Гостьовий звіт у Telegram",
  guest_lead: "Новий лід з Telegram",
  guest_refund: "Потрібно повернути оплату гостю",
  billing_problem: "Платіж потребує перевірки",
  cars_bill: "Рахунок за куплені авто",
  referral_bonus: "Подарунок за рекомендацію",
  access_request: "Заявка на доступ",
  partner_terms: "Змінено умови рефералки",
  partner_save: "Збережено партнера",
  partner_payout: "Позначено виплату партнеру",
  company_referral: "Змінено, звідки прийшла компанія",
});

export const AUDIT_GROUPS = ["clients", "reports", "team", "access", "settings"] as const;
export type AuditGroup = (typeof AUDIT_GROUPS)[number];

export const AUDIT_GROUP_LABEL: Record<AuditGroup, string> = L({
  clients: "Клієнти",
  reports: "Аналізи й звіти",
  team: "Команда й доступи",
  access: "Входи й безпека",
  settings: "Налаштування",
});

export function auditGroupOf(action: string): AuditGroup {
  if (action.startsWith("client_") || action === "report_client") return "clients";
  if (action.startsWith("report_") || action.startsWith("analyze") || action === "unlock" || action === "parts_search" || action === "lesson" || action.startsWith("review_") || action === "shop_request" || action === "shop_quote") return "reports";
  if (action.startsWith("invite_") || action.startsWith("user_") || action.startsWith("team_") || action === "goals") return "team";
  if (action.startsWith("login") || action.startsWith("password") || action === "logout" || action === "telegram_link") return "access";
  return "settings";
}

export const isAuditGroup = (v: unknown): v is AuditGroup => typeof v === "string" && (AUDIT_GROUPS as readonly string[]).includes(v);

export function actionsMatching(q: string): string[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  return Object.keys(ACTION_LABEL).filter((k) => ACTION_LABEL[k].toLowerCase().includes(needle));
}
