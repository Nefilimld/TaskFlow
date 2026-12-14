import type { TaskPriority } from "@prisma/client";
import { ArrowDown, ArrowUp, Flame, Minus } from "lucide-react";
import type { ComponentType } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const PRIORITY_META: Record<
  TaskPriority,
  {
    label: string;
    variant: "critical" | "high" | "medium" | "low";
    Icon: ComponentType<{ className?: string }>;
  }
> = {
  CRITICAL: {
    label: "Критический",
    variant: "critical",
    Icon: Flame,
  },
  HIGH: {
    label: "Высокий",
    variant: "high",
    Icon: ArrowUp,
  },
  MEDIUM: {
    label: "Средний",
    variant: "medium",
    Icon: Minus,
  },
  LOW: {
    label: "Низкий",
    variant: "low",
    Icon: ArrowDown,
  },
};

export function PriorityBadge({
  priority,
  className,
}: {
  priority: TaskPriority;
  className?: string;
}) {
  const meta = PRIORITY_META[priority];
  const Icon = meta.Icon;

  return (
    <Badge variant={meta.variant} className={cn("gap-1 px-2 py-0.5 text-[11px]", className)}>
      <Icon className="h-3 w-3 shrink-0" />
      <span>{meta.label}</span>
    </Badge>
  );
}
