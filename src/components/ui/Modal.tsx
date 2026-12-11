"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export function Modal({
  open,
  onClose,
  title,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const tc = useTranslations("common");
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  // Portal to <body> so the overlay escapes any ancestor that creates a
  // containing block and covers the viewport.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-4 sm:p-8"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "relative mt-6 w-full max-w-lg rounded-[18px] border border-line bg-paper shadow-pop",
          "animate-[pop_0.16s_ease-out] motion-reduce:animate-none",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-4 sm:px-6">
          <h2 className="display text-[22px] text-ink">{title}</h2>
          <button
            onClick={onClose}
            aria-label={tc("close")}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface text-ink"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-5 pb-5 sm:px-6 sm:pb-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
