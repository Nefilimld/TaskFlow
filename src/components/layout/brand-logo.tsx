import { Layers } from "lucide-react";
import { cn } from "@/lib/utils";

export function BrandLogo({
  className,
  compact = false,
  tone = "auto",
}: {
  className?: string;
  compact?: boolean;
  tone?: "auto" | "light" | "dark" | "on-accent";
}) {
  const iconBoxClass =
    tone === "on-accent"
      ? "bg-white/20 text-white border border-white/30"
      : "bg-[image:var(--gradient-sunrise-pill)] text-white shadow-[var(--shadow-xs)]";

  const wordmarkClass =
    tone === "on-accent"
      ? "text-white"
      : tone === "light"
        ? "text-[#0F172A]"
        : tone === "dark"
          ? "text-[#F1F5F9]"
          : "text-[var(--color-foreground)]";

  const accentSuffixClass =
    tone === "on-accent"
      ? "text-[#DBEAFE]"
      : tone === "light"
        ? "text-[#2563EB]"
        : "text-[var(--color-accent)]";

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
          iconBoxClass
        )}
        aria-hidden="true"
      >
        <Layers className="h-4.5 w-4.5" strokeWidth={2.1} />
      </span>
      {!compact && (
        <span className={cn("text-lg font-semibold tracking-tight", wordmarkClass)}>
          Task<span className={accentSuffixClass}>Flow</span>
        </span>
      )}
    </div>
  );
}
