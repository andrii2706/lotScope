import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { BillingProvider, CardProvider } from "@/types/billing";

const env = (k: string) => (process.env[k] || "").trim();
const WFP_API = () => env("WAYFORPAY_API_URL") || "https://api.wayforpay.com/api";
const LIQPAY_CHECKOUT = () => env("LIQPAY_CHECKOUT_URL") || "https://www.liqpay.ua/api/3/checkout";
const STRIPE_API = () => (env("STRIPE_API_URL") || "https://api.stripe.com").replace(/\/+$/, "");
const TIMEOUT = 20_000;
export const STRIPE_TOLERANCE_S = 300;

export class PaymentError extends Error {
  constructor(public detail: string) {
    super("Не вдалося відкрити оплату. Спробуйте інший спосіб або пізніше.");
  }
}

export function providersConfigured(): Record<BillingProvider, boolean> {
  return {
    wayforpay: Boolean(env("WAYFORPAY_MERCHANT") && env("WAYFORPAY_SECRET")),
    liqpay: Boolean(env("LIQPAY_PUBLIC_KEY") && env("LIQPAY_PRIVATE_KEY")),
    stripe: Boolean(env("STRIPE_SECRET_KEY") && env("STRIPE_WEBHOOK_SECRET")),
    invoice: true,
  };
}

const sameText = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export interface CheckoutOrder {
  id: string;
  title: string;
  amount: number;
  currency: string;
}

export interface CheckoutUrls {
  base: string;
  returnUrl: string;
  cancelUrl: string;
  lang: "uk" | "pl";
}

export const fixed2 = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
const wfpAmount = (n: number) => String(Math.round(n * 100) / 100);

export const hmacMd5 = (secret: string, parts: (string | number)[]) => createHmac("md5", secret).update(parts.join(";"), "utf8").digest("hex");

export function wayforpayInvoiceBody(order: CheckoutOrder, urls: CheckoutUrls, now: Date) {
  const merchant = env("WAYFORPAY_MERCHANT");
  const domain = env("WAYFORPAY_DOMAIN") || new URL(urls.base).host;
  const orderDate = Math.floor(now.getTime() / 1000);
  const amount = wfpAmount(order.amount);
  const name = order.title.slice(0, 200);
  const signature = hmacMd5(env("WAYFORPAY_SECRET"), [merchant, domain, order.id, orderDate, amount, order.currency, name, 1, amount]);
  return {
    transactionType: "CREATE_INVOICE",
    merchantAccount: merchant,
    merchantAuthType: "SimpleSignature",
    merchantDomainName: domain,
    merchantSignature: signature,
    apiVersion: 1,
    language: urls.lang === "pl" ? "EN" : "UA",
    serviceUrl: `${urls.base}/api/billing/hook/wayforpay`,
    orderReference: order.id,
    orderDate,
    amount,
    currency: order.currency,
    productName: [name],
    productPrice: [amount],
    productCount: [1],
  };
}

async function wayforpayCheckout(order: CheckoutOrder, urls: CheckoutUrls): Promise<string> {
  const res = await fetch(WFP_API(), {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(wayforpayInvoiceBody(order, urls, new Date())),
    signal: AbortSignal.timeout(TIMEOUT),
    cache: "no-store",
  }).catch((e: unknown) => {
    throw new PaymentError(`wayforpay fetch: ${String(e)}`);
  });
  const json = (await res.json().catch(() => null)) as { invoiceUrl?: unknown; reason?: unknown; reasonCode?: unknown } | null;
  const url = typeof json?.invoiceUrl === "string" ? json.invoiceUrl : "";
  const ok = String(json?.reasonCode) === "1100" || String(json?.reason) === "1100" || String(json?.reason).toLowerCase() === "ok" || String(json?.reasonCode).toLowerCase() === "ok";
  if (!res.ok || !ok || !/^https:\/\//.test(url)) throw new PaymentError(`wayforpay ${res.status} ${JSON.stringify(json).slice(0, 300)}`);
  return url;
}

export interface WayforpayCallback {
  merchantAccount?: string;
  orderReference?: string;
  merchantSignature?: string;
  amount?: number | string;
  currency?: string;
  authCode?: string;
  cardPan?: string;
  transactionStatus?: string;
  reasonCode?: number | string;
  reason?: string;
}

export function verifyWayforpay(body: WayforpayCallback): boolean {
  const secret = env("WAYFORPAY_SECRET");
  if (!secret || typeof body.merchantSignature !== "string" || body.merchantAccount !== env("WAYFORPAY_MERCHANT")) return false;
  const want = hmacMd5(secret, [body.merchantAccount ?? "", body.orderReference ?? "", body.amount ?? "", body.currency ?? "", body.authCode ?? "", body.cardPan ?? "", body.transactionStatus ?? "", body.reasonCode ?? ""]);
  return sameText(want, body.merchantSignature);
}

export function wayforpayAccept(orderReference: string, now: Date) {
  const time = Math.floor(now.getTime() / 1000);
  return { orderReference, status: "accept", time, signature: hmacMd5(env("WAYFORPAY_SECRET"), [orderReference, "accept", time]) };
}

export const liqpaySign = (privateKey: string, data: string, algo: "sha1" | "sha3-256" = "sha1") => createHash(algo).update(privateKey + data + privateKey).digest("base64");

export function liqpayForm(order: CheckoutOrder, urls: CheckoutUrls): { action: string; data: string; signature: string } {
  const payload = {
    version: 3,
    public_key: env("LIQPAY_PUBLIC_KEY"),
    action: "pay",
    amount: Number(fixed2(order.amount)),
    currency: order.currency,
    description: order.title.slice(0, 200),
    order_id: order.id,
    result_url: urls.returnUrl,
    server_url: `${urls.base}/api/billing/hook/liqpay`,
    language: urls.lang === "pl" ? "en" : "uk",
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64");
  return { action: LIQPAY_CHECKOUT(), data, signature: liqpaySign(env("LIQPAY_PRIVATE_KEY"), data) };
}

export function verifyLiqpay(data: string, signature: string): boolean {
  const key = env("LIQPAY_PRIVATE_KEY");
  if (!key || !data || !signature) return false;
  return sameText(liqpaySign(key, data, "sha1"), signature) || sameText(liqpaySign(key, data, "sha3-256"), signature);
}

export function decodeLiqpay(data: string): { order_id?: string; status?: string; amount?: number; currency?: string; public_key?: string; err_description?: string } | null {
  try {
    const json = JSON.parse(Buffer.from(data, "base64").toString("utf8"));
    return json && typeof json === "object" ? json : null;
  } catch {
    return null;
  }
}

export const LIQPAY_PAID = new Set(process.env.NODE_ENV === "production" ? ["success"] : ["success", "sandbox"]);
export const LIQPAY_FAILED = new Set(["error", "failure", "reversed"]);

export function stripeSessionForm(order: CheckoutOrder, urls: CheckoutUrls): URLSearchParams {
  const f = new URLSearchParams();
  f.set("mode", "payment");
  f.set("line_items[0][price_data][currency]", order.currency.toLowerCase());
  f.set("line_items[0][price_data][product_data][name]", order.title.slice(0, 200));
  f.set("line_items[0][price_data][unit_amount]", String(Math.round(order.amount * 100)));
  f.set("line_items[0][quantity]", "1");
  f.set("success_url", urls.returnUrl);
  f.set("cancel_url", urls.cancelUrl);
  f.set("client_reference_id", order.id);
  f.set("metadata[order_id]", order.id);
  f.set("locale", urls.lang === "pl" ? "pl" : "auto");
  return f;
}

async function stripeCheckout(order: CheckoutOrder, urls: CheckoutUrls): Promise<string> {
  const res = await fetch(`${STRIPE_API()}/v1/checkout/sessions`, {
    method: "POST",
    headers: { authorization: `Bearer ${env("STRIPE_SECRET_KEY")}`, "content-type": "application/x-www-form-urlencoded" },
    body: stripeSessionForm(order, urls),
    signal: AbortSignal.timeout(TIMEOUT),
    cache: "no-store",
  }).catch((e: unknown) => {
    throw new PaymentError(`stripe fetch: ${String(e)}`);
  });
  const json = (await res.json().catch(() => null)) as { url?: unknown; error?: { message?: string } } | null;
  if (!res.ok || typeof json?.url !== "string") throw new PaymentError(`stripe ${res.status} ${json?.error?.message ?? ""}`);
  return json.url;
}

export function verifyStripe(header: string | null, raw: string, now: Date): boolean {
  const secret = env("STRIPE_WEBHOOK_SECRET");
  if (!secret || !header) return false;
  let ts = "";
  const sigs: string[] = [];
  for (const part of header.split(",")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k === "t") ts = v;
    else if (k === "v1") sigs.push(v);
  }
  const t = Number(ts);
  if (!ts || !Number.isFinite(t) || Math.abs(now.getTime() / 1000 - t) > STRIPE_TOLERANCE_S) return false;
  const want = createHmac("sha256", secret).update(`${ts}.${raw}`, "utf8").digest("hex");
  return sigs.some((s) => sameText(want, s));
}

export async function startCardCheckout(provider: CardProvider, order: CheckoutOrder, urls: CheckoutUrls): Promise<string> {
  if (provider === "wayforpay") return wayforpayCheckout(order, urls);
  if (provider === "stripe") return stripeCheckout(order, urls);
  return `${urls.base}/api/billing/liqpay/${encodeURIComponent(order.id)}`;
}
