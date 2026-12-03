"use client";

import Link from "next/link";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { dismissToast as dismiss, useToasts } from "@/lib/client/toast";
import { t } from "@/lib/shared/i18n";

export function ToastHost() {
  const list = useToasts();
  if (!list.length) return null;
  return (
    <div className="no-print toast toast-end toast-bottom z-[70] mb-16 w-full max-w-sm lg:mb-0" aria-live="polite">
      {list.map((i) => {
        const Icon = i.tone === "bad" ? CircleAlert : i.tone === "good" ? CircleCheck : Info;
        const color = i.tone === "bad" ? "text-error" : i.tone === "good" ? "text-success" : "text-primary";
        const inner = (
          <>
            <Icon className={`mt-0.5 size-5 shrink-0 ${color}`} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{i.title}</span>
              {i.body && <span className="block truncate text-muted">{i.body}</span>}
            </span>
          </>
        );
        return (
          <div key={i.id} role="status" className="alert w-full items-start gap-3 rounded-xl border-base-300 bg-base-100 text-sm shadow-lg">
            {i.href ? (
              <Link href={i.href} onClick={() => dismiss(i.id)} className="flex min-w-0 flex-1 items-start gap-3 hover:underline">
                {inner}
              </Link>
            ) : (
              <span className="flex min-w-0 flex-1 items-start gap-3">{inner}</span>
            )}
            <button type="button" aria-label={t("Закрити")} onClick={() => dismiss(i.id)} className="rounded-md p-0.5 text-muted hover:text-ink">
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
