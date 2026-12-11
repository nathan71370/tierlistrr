import * as React from "react";
import { cn } from "@/lib/utils";

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("caption block mb-1.5", className)} {...props} />;
}

const fieldBase =
  "w-full bg-surface border border-line rounded-[10px] px-3.5 py-2.5 text-[15px] text-ink " +
  "placeholder:text-muted outline-none transition-colors " +
  "hover:border-muted focus:border-ink";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(fieldBase, "h-11", className)} {...props} />;
});

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(fieldBase, "min-h-24 resize-y", className)}
      {...props}
    />
  );
});
