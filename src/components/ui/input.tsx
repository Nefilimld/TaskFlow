import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type InputProps = InputHTMLAttributes<HTMLInputElement>;

export function Input({ className, type = "text", ...props }: InputProps) {
  return (
    <input
      type={type}
      className={cn(
        "flex h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-3.5 py-2 text-sm text-[var(--color-foreground)] shadow-[var(--shadow-xs)] transition-colors duration-150 placeholder:text-[var(--color-subtle-foreground)] hover:border-[var(--color-border-strong)] focus-visible:border-[var(--color-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-soft)] disabled:cursor-not-allowed disabled:bg-[var(--color-surface-2)] disabled:opacity-60 aria-[invalid=true]:border-[var(--color-priority-critical-text)] aria-[invalid=true]:focus-visible:ring-[var(--color-priority-critical-bg)]",
        className
      )}
      {...props}
    />
  );
}
