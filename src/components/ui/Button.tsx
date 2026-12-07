"use client";

import type React from "react";

const VARIANT = {
  primary: "btn-primary",
  secondary: "border-base-300 bg-base-100 hover:bg-base-200",
  ghost: "btn-ghost",
  danger: "btn-ghost text-error hover:bg-error/10",
};

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof VARIANT;
  size?: "md" | "lg";
}) {
  return (
    <button type="button" {...props} className={`btn ${size === "lg" ? "btn-lg" : ""} ${VARIANT[variant]} font-semibold ${className}`}>
      {children}
    </button>
  );
}
