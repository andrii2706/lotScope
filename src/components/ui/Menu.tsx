"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export function Menu({
  label,
  button,
  buttonClassName = "",
  panelClassName = "w-64",
  align = "end",
  side = "bottom",
  role = "menu",
  children,
}: {
  label: string;
  button: ReactNode;
  buttonClassName?: string;
  panelClassName?: string;
  align?: "start" | "end" | "center";
  side?: "bottom" | "top";
  role?: "menu" | "dialog";
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const button = trigger.current;
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    panel.current?.querySelector<HTMLElement>('[role="menuitem"], a, button')?.focus();
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      if (!document.activeElement || document.activeElement === document.body) button?.focus();
    };
  }, [open]);

  const close = () => setOpen(false);

  const onPanelKey = (e: KeyboardEvent<HTMLElement>) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const items = Array.from(panel.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    if (!items.length) return;
    e.preventDefault();
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : e.key === "ArrowDown" ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
    items[next].focus();
  };

  const place = `${align === "end" ? "dropdown-end" : align === "center" ? "dropdown-center" : "dropdown-start"} ${side === "top" ? "dropdown-top" : "dropdown-bottom"}`;
  const shell = `dropdown-content z-50 rounded-box border border-base-300 bg-base-100 text-base-content shadow-xl ${side === "top" ? "mb-3" : "mt-2"} ${panelClassName}`;

  return (
    <div ref={wrap} className={`dropdown ${place} ${open ? "dropdown-open" : "dropdown-close"}`}>
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-haspopup={role}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        className={buttonClassName}
      >
        {button}
      </button>
      {open &&
        (role === "menu" ? (
          <ul ref={(el) => void (panel.current = el)} id={id} role="menu" aria-label={label} onKeyDown={onPanelKey} className={`menu flex-nowrap p-1.5 ${shell}`}>
            {children(close)}
          </ul>
        ) : (
          <div ref={(el) => void (panel.current = el)} id={id} role="dialog" aria-label={label} onKeyDown={onPanelKey} className={`overflow-hidden ${shell}`}>
            {children(close)}
          </div>
        ))}
    </div>
  );
}

export function MenuLink({ href, onPick, icon, children, hint }: { href: string; onPick: () => void; icon?: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <li role="none">
      <Link href={href} role="menuitem" onClick={onPick} className="gap-3 py-2.5 font-medium">
        {icon && <span className="text-muted">{icon}</span>}
        <span className="min-w-0 flex-1">{children}</span>
        {hint}
      </Link>
    </li>
  );
}

export function MenuButton({ onClick, icon, children, tone }: { onClick: () => void; icon?: ReactNode; children: ReactNode; tone?: "bad" }) {
  return (
    <li role="none">
      <button type="button" role="menuitem" onClick={onClick} className={`gap-3 py-2.5 font-medium ${tone === "bad" ? "text-error hover:bg-error/10" : ""}`}>
        {icon && <span className={tone === "bad" ? "" : "text-muted"}>{icon}</span>}
        <span className="min-w-0 flex-1">{children}</span>
      </button>
    </li>
  );
}

export function MenuSeparator() {
  return <li role="separator" className="menu-title my-1 h-px bg-base-300 p-0" />;
}

export function MenuHeader({ children }: { children: ReactNode }) {
  return (
    <li role="none" className="mb-1 border-b border-base-300 px-2.5 pb-3 pt-1.5">
      {children}
    </li>
  );
}
