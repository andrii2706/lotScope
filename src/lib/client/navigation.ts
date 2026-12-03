import { homeFor } from "../shared/roles.ts";
import { currentUser } from "./me.ts";

export function safeNext(): string {
  if (typeof window === "undefined") return "/";
  const next = new URLSearchParams(window.location.search).get("next") || "/";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export function afterLogin(): string {
  const next = safeNext();
  if (next !== "/") return next;
  const user = currentUser();
  return user ? homeFor(user.role) : "/";
}
