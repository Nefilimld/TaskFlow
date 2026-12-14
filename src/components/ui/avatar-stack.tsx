"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn, getInitials } from "@/lib/utils";

export interface AvatarPerson {
  id: string;
  name: string;
  image?: string | null;
  subtitle?: string | null;
}

const AVATAR_TONES = [
  "bg-[var(--color-accent-soft)] text-[var(--color-accent)] border-[var(--color-accent-border)]",
  "bg-[var(--color-priority-low-bg)] text-[var(--color-priority-low-text)] border-[var(--color-priority-low-border)]",
  "bg-[var(--color-priority-high-bg)] text-[var(--color-priority-high-text)] border-[var(--color-priority-high-border)]",
  "bg-[var(--color-surface-2)] text-[var(--color-secondary-foreground)] border-[var(--color-border-strong)]",
];

export function AvatarStack({
  people,
  maxVisible = 4,
  size = "md",
  className,
}: {
  people: ReadonlyArray<AvatarPerson>;
  maxVisible?: number;
  size?: "sm" | "md";
  className?: string;
}) {
  if (people.length === 0) {
    return null;
  }

  const visible = people.slice(0, maxVisible);
  const overflowCount = people.length - visible.length;
  const sizeClass =
    size === "sm" ? "h-6 w-6 text-[10px]" : "h-7.5 w-7.5 text-[11px]";

  return (
    <TooltipProvider delayDuration={180} skipDelayDuration={0}>
      <div className={cn("flex items-center -space-x-2", className)}>
        {visible.map((person, index) => {
          const tone = AVATAR_TONES[index % AVATAR_TONES.length]!;

          return (
            <Tooltip key={person.id}>
              <TooltipTrigger asChild>
                <span
                  tabIndex={0}
                  className={cn(
                    "relative inline-flex shrink-0 items-center justify-center rounded-full border-2 border-[var(--color-background)] font-semibold ring-1 ring-white/10 transition-transform duration-150 hover:z-10 hover:-translate-y-0.5 focus-visible:z-10",
                    sizeClass,
                    tone
                  )}
                >
                  {person.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- внешние OAuth-аватары с произвольных доменов
                    <img
                      src={person.image}
                      alt={person.name}
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    <span>{getInitials(person.name)}</span>
                  )}
                </span>
              </TooltipTrigger>
              <TooltipContent>
                <p className="font-semibold">{person.name}</p>
                {person.subtitle && (
                  <p className="text-[11px] text-[var(--color-muted-foreground)]">
                    {person.subtitle}
                  </p>
                )}
              </TooltipContent>
            </Tooltip>
          );
        })}

        {overflowCount > 0 && (
          <span
            className={cn(
              "relative inline-flex shrink-0 items-center justify-center rounded-full border-2 border-[var(--color-background)] bg-[var(--color-surface-2)] font-semibold text-[var(--color-secondary-foreground)] tabular-nums",
              sizeClass
            )}
          >
            +{overflowCount}
          </span>
        )}
      </div>
    </TooltipProvider>
  );
}
