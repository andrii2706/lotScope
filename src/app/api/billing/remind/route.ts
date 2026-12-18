import { requireUser } from "@/lib/server/auth";
import { remindAdmins } from "@/lib/server/billing";
import { route } from "@/lib/server/route";

async function handlePOST() {
  const user = await requireUser("analyze");
  if (user instanceof Response) return user;
  const sent = await remindAdmins(user.companyId, user.name);
  return Response.json({ ok: true, sent });
}

export const POST = route(handlePOST);
