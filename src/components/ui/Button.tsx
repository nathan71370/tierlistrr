import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

// Inkrr buttons: the main one is ink on paper, the quiet one a bordered surface.
const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-paper",
  secondary: "bg-surface text-ink border border-line hover:border-ink",
  ghost: "text-muted hover:bg-surface hover:text-ink",
  danger: "text-danger border border-line hover:border-danger",
};

const SIZES: Record<Size, string> = {
  sm: "h-[34px] px-[13px] text-sm",
  md: "h-10 px-[18px] text-[15px]",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md") {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold",
    "transition-colors duration-150 cursor-pointer select-none whitespace-nowrap",
    "disabled:opacity-50 disabled:pointer-events-none",
    SIZES[size],
    VARIANTS[variant],
  );
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button({ variant, size, className, ...props }, ref) {
    return (
      <button
        ref={ref}
        className={cn(buttonClasses(variant, size), className)}
        {...props}
      />
    );
  },
);

/** Pill for a choice among a few (participants, image source, how many). */
export function chipClasses(active: boolean) {
  return cn(
    "inline-flex h-[34px] items-center justify-center gap-1.5 rounded-full border px-3 text-[13.5px] font-medium transition-colors",
    active
      ? "border-ink bg-ink text-paper"
      : "border-line text-muted hover:border-muted hover:text-ink",
  );
}
