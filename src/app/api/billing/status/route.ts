import { requireUser } from "@/lib/server/auth";
import { billingStatus } from "@/lib/server/billing";
import { route } from "@/lib/server/route";

async function handleGET() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (user.role === "superadmin" || user.companyKind !== "team") return Response.json({ mode: "contract", blocked: null, expiring: false, active: true, until: null, left: null, pack: null, due: null });
  const s = await billingStatus(user.companyId);
  return Response.json({ mode: s.mode, blocked: s.blocked, expiring: s.expiring, active: s.active, until: s.until, left: s.usage?.left ?? null, pack: s.usage?.pack ?? null, due: s.cars?.due ?? null });
}

export const GET = route(handleGET);
