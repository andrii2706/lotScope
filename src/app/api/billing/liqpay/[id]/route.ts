import { query } from "@/lib/server/db";
import { appUrl, text } from "@/lib/server/http";
import { liqpayForm } from "@/lib/server/payments";
import { route } from "@/lib/server/route";
import { langOf, t, withLang } from "@/lib/shared/i18n";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function handleGET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = text((await params).id, 40);
  const row = (
    await query<{ id: string; title: string; amount: string; currency: string; kind: string; item: { token?: string }; market: string | null }>(
      `select o.id, o.title, o.amount, o.currency, o.kind, o.item, c.settings->>'market' as market from billing_orders o join companies c on c.id = o.company_id
        where o.id = $1 and o.provider = 'liqpay' and o.status = 'pending' and o.created_at > now() - interval '1 day'`,
      [id],
    )
  )[0];
  if (!row) return new Response("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const lang = langOf(row.market);
  const origin = appUrl(request);
  const back = row.kind === "guest" && row.item.token ? `${origin}/g/${row.item.token}` : `${origin}/billing?order=${row.id}`;
  const form = liqpayForm({ id: row.id, title: row.title, amount: Number(row.amount), currency: row.currency }, { base: origin, returnUrl: back, cancelUrl: back, lang: lang === "pl" ? "pl" : "uk" });
  const label = withLang(lang, () => t("Перейти до оплати"));
  const html = `<!doctype html><html lang="${lang === "pl" ? "pl" : "uk"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>LotScope</title></head>
<body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f4f3ef">
<form id="f" method="POST" action="${esc(form.action)}" accept-charset="utf-8" style="text-align:center">
<input type="hidden" name="data" value="${esc(form.data)}"><input type="hidden" name="signature" value="${esc(form.signature)}">
<p>${esc(row.title)}</p><button type="submit" style="font:600 16px system-ui;padding:12px 20px;border-radius:10px;border:0;background:#2b59ff;color:#fff;cursor:pointer">${esc(label)}</button>
</form><script>document.getElementById("f").submit()</script></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

export const GET = route(handleGET);
