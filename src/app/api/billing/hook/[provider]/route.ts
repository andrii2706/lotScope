import { after } from "next/server";
import { registerGuestHooks } from "@/lib/server/guest";
import { markOrderFailed, markOrderPaid } from "@/lib/server/billing";
import { query } from "@/lib/server/db";
import { route } from "@/lib/server/route";
import {
  LIQPAY_FAILED,
  LIQPAY_PAID,
  decodeLiqpay,
  verifyLiqpay,
  verifyStripe,
  verifyWayforpay,
  wayforpayAccept,
  type WayforpayCallback,
} from "@/lib/server/payments";

export const maxDuration = 300;

registerGuestHooks((fn) => after(fn));

async function orderFor(id: unknown, provider: string): Promise<string | null> {
  if (typeof id !== "string" || !/^ls[a-f0-9]{16}$/.test(id)) return null;
  const rows = await query<{ id: string }>("select id from billing_orders where id = $1 and provider = $2", [id, provider]);
  return rows[0]?.id ?? null;
}

function parseWayforpay(raw: string): WayforpayCallback | null {
  try {
    const json = JSON.parse(raw);
    return json && typeof json === "object" ? json : null;
  } catch {
    const params = new URLSearchParams(raw);
    const first = [...params.keys()][0];
    if (!first) return null;
    try {
      return JSON.parse(first);
    } catch {
      return null;
    }
  }
}

async function wayforpay(raw: string): Promise<Response> {
  const body = parseWayforpay(raw);
  if (!body || !verifyWayforpay(body)) {
    console.error("[billing] wayforpay bad signature");
    return new Response("bad signature", { status: 400 });
  }
  const id = await orderFor(body.orderReference, "wayforpay");
  if (id) {
    if (body.transactionStatus === "Approved") await markOrderPaid(id, { amount: Number(body.amount), currency: body.currency, ref: body.authCode, by: "wayforpay" });
    else if (body.transactionStatus === "Declined" || body.transactionStatus === "Expired") await markOrderFailed(id, `${body.transactionStatus} ${body.reason ?? ""}`.trim());
  }
  return Response.json(wayforpayAccept(String(body.orderReference ?? ""), new Date()));
}

async function liqpay(raw: string): Promise<Response> {
  const params = new URLSearchParams(raw);
  const data = params.get("data") ?? "";
  const signature = params.get("signature") ?? "";
  if (!verifyLiqpay(data, signature)) {
    console.error("[billing] liqpay bad signature");
    return new Response("bad signature", { status: 400 });
  }
  const body = decodeLiqpay(data);
  if (body && body.public_key === (process.env.LIQPAY_PUBLIC_KEY || "").trim()) {
    const id = await orderFor(body.order_id, "liqpay");
    if (id && LIQPAY_PAID.has(body.status ?? "")) await markOrderPaid(id, { amount: Number(body.amount), currency: body.currency, by: "liqpay" });
    else if (id && LIQPAY_FAILED.has(body.status ?? "")) await markOrderFailed(id, `${body.status} ${body.err_description ?? ""}`.trim());
  }
  return new Response("ok");
}

interface StripeEvent {
  type?: string;
  data?: { object?: { client_reference_id?: string; metadata?: { order_id?: string }; payment_status?: string; amount_total?: number; currency?: string; payment_intent?: string } };
}

async function stripe(raw: string, signature: string | null): Promise<Response> {
  if (!verifyStripe(signature, raw, new Date())) {
    console.error("[billing] stripe bad signature");
    return new Response("bad signature", { status: 400 });
  }
  let event: StripeEvent;
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("bad json", { status: 400 });
  }
  const s = event.data?.object;
  const id = await orderFor(s?.metadata?.order_id ?? s?.client_reference_id, "stripe");
  if (id && s) {
    if ((event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") && s.payment_status === "paid") {
      await markOrderPaid(id, { amount: (s.amount_total ?? 0) / 100, currency: s.currency, ref: s.payment_intent, by: "stripe" });
    } else if (event.type === "checkout.session.async_payment_failed" || event.type === "checkout.session.expired") {
      await markOrderFailed(id, event.type.replace("checkout.session.", ""));
    }
  }
  return Response.json({ received: true });
}

async function handlePOST(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const provider = (await params).provider;
  const raw = await request.text();
  if (provider === "wayforpay") return wayforpay(raw);
  if (provider === "liqpay") return liqpay(raw);
  if (provider === "stripe") return stripe(raw, request.headers.get("stripe-signature"));
  return new Response("not found", { status: 404 });
}

export const POST = route(handlePOST);
