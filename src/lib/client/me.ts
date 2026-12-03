"use client";

import { useSyncExternalStore } from "react";
import { can } from "../shared/roles.ts";
import { langOf } from "../shared/i18n.ts";
import { rememberLang } from "./lang.ts";
import type { Me, MeState, Permission } from "@/types/auth";

export { ROLE_LABEL } from "../shared/roles.ts";

let state: MeState = { status: "loading" };
let inflight: Promise<void> | null = null;
let lastUserId: string | null | undefined;
const listeners = new Set<() => void>();
const userHooks = new Set<(id: string | null) => void>();

export function onUserChange(hook: (id: string | null) => void): () => void {
  userHooks.add(hook);
  if (lastUserId !== undefined) hook(lastUserId);
  return () => userHooks.delete(hook);
}

function settle(user: Me | null) {
  const id = user?.id ?? null;
  if (id !== lastUserId) {
    lastUserId = id;
    userHooks.forEach((h) => h(id));
  }
}

export function refreshMe(): Promise<void> {
  inflight ??= fetch("/api/auth/me", { cache: "no-store" })
    .then((r) => r.json())
    .then((d: { user: Me | null; dbConfigured: boolean; dbError?: string }) => {
      if (d.user) rememberLang(langOf(d.user.market));
      state = { status: "ready", user: d.user, dbConfigured: d.dbConfigured, dbError: d.dbError };
      settle(d.user);
    })
    .catch(() => {
      state = { status: "ready", user: null, dbConfigured: true };
      settle(null);
    })
    .finally(() => {
      inflight = null;
      listeners.forEach((l) => l());
    });
  return inflight;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (state.status === "loading") void refreshMe();
  return () => listeners.delete(cb);
}

const LOADING: MeState = { status: "loading" };

export function useMe(): MeState {
  return useSyncExternalStore(subscribe, () => state, () => LOADING);
}

export function useCan(permission: Permission): boolean {
  const me = useMe();
  return me.status === "ready" && Boolean(me.user) && can(me.user, permission);
}

export function currentUser(): Me | null {
  return state.status === "ready" ? state.user : null;
}
