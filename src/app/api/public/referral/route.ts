import { audit } from "@/lib/server/audit";
import { superadmins } from "@/lib/server/billing";
import { query } from "@/lib/server/db";
import { fail, readJson, text } from "@/lib/server/http";
import { notifyUser } from "@/lib/server/notify";
import { inviteBy } from "@/lib/server/partners";
import { route } from "@/lib/server/route";
import { leadContact } from "@/lib/shared/guest";
import { t, withLang } from "@/lib/shared/i18n";
import { normalizeRefCode } from "@/lib/shared/refCode";

const WINDOW = 60 * 60_000;
const PER_IP = 5;
const hits = new Map<string, { count: number; until: number }>();

function limited(key: string): boolean {
  const now = Date.now();
  const h = hits.get(key);
  if (h && h.until > now) {
    if (h.count >= PER_IP) return true;
    h.count++;
    return false;
  }
  hits.set(key, { count: 1, until: now + WINDOW });
  return false;
}

function codeOf(url: URL | Record<string, unknown>): { kind: "ref" | "partner"; code: string } | null {
  const get = (k: string) => (url instanceof URL ? url.searchParams.get(k) : url[k]);
  const partner = normalizeRefCode(get("partner"));
  if (partner) return { kind: "partner", code: partner };
  const ref = normalizeRefCode(get("ref"));
  return ref ? { kind: "ref", code: ref } : null;
}

async function handleGET(request: Request) {
  const code = codeOf(new URL(request.url));
  if (!code) return Response.json({ invite: null });
  return Response.json({ invite: await inviteBy(code.kind, code.code) });
}

async function handlePOST(request: Request) {
  const body = await readJson<Record<string, unknown>>(request);
  const company = text(body?.company, 120);
  const name = text(body?.name, 80);
  const contact = leadContact(text(body?.contact, 120));
  if (!company || !name) return fail(400, "Вкажіть назву компанії та ваше ім'я.");
  if (!contact || (!contact.includes("@") && contact.replace(/\D/g, "").length < 7)) return fail(400, "Вкажіть телефон або пошту, щоб ми могли з вами зв'язатися.");
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
  if (limited(ip)) return fail(429, "Забагато заявок. Спробуйте через годину.");
  const code = body ? codeOf(body) : null;
  const invite = code ? await inviteBy(code.kind, code.code) : null;
  const ref = code && invite ? `${code.kind === "partner" ? "partner" : "ref"}:${code.code}` : "";
  await query("insert into leads (source, name, contact, company, ref, kind) values ('site', $1, $2, $3, $4, 'access')", [name, contact, company, ref]);
  await audit(null, "access_request", company, `${name} · ${contact}${ref ? ` · ${ref}` : ""}`, null);
  for (const admin of await superadmins()) {
    await notifyUser(admin, withLang("uk", () => ({ title: t("Заявка на доступ"), body: `${company} · ${name} · ${contact}`, url: "/admin?tab=leads" }))).catch(() => undefined);
  }
  return Response.json({ ok: true });
}

export const GET = route(handleGET);
export const POST = route(handlePOST);
