"use client";

import type { TaskPriority } from "@prisma/client";
import { Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function QuickAddTask({
  columnId,
  onCreate,
}: {
  columnId: string;
  onCreate: (payload: {
    columnId: string;
    title: string;
    priority: TaskPriority;
  }) => Promise<boolean>;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (trimmed.length < 2) {
      return;
    }

    setIsSubmitting(true);
    const ok = await onCreate({
      columnId,
      title: trimmed,
      priority,
    });
    setIsSubmitting(false);

    if (ok) {
      setTitle("");
      setPriority("MEDIUM");
      setIsOpen(false);
    }
  }

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="tactile-press mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--color-border-strong)] px-3 py-2 text-xs font-medium text-[var(--color-muted-foreground)] transition-colors hover:border-[var(--color-accent-border)] hover:bg-[var(--color-surface-1)]/60 hover:text-[var(--color-foreground)] cursor-pointer"
      >
        <Plus className="h-3.5 w-3.5" />
        Добавить задачу
      </button>
    );
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="mt-3 space-y-2.5 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface-1)] p-3 shadow-[var(--shadow-card)]"
    >
      <textarea
        rows={2}
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setIsOpen(false);
          }
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }}
        placeholder="Название новой задачи..."
        disabled={isSubmitting}
        className="w-full resize-none rounded-lg border border-[var(--color-border)] bg-[var(--color-column)] px-2.5 py-2 text-xs text-[var(--color-foreground)] placeholder:text-[var(--color-subtle-foreground)] focus:border-[var(--color-accent)] focus:outline-none"
      />

      <div className="flex items-center justify-between gap-2">
        <Select
          value={priority}
          onValueChange={(value) => setPriority(value as TaskPriority)}
          disabled={isSubmitting}
        >
          <SelectTrigger className="h-8 w-[126px] text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="CRITICAL">Критический</SelectItem>
            <SelectItem value="HIGH">Высокий</SelectItem>
            <SelectItem value="MEDIUM">Средний</SelectItem>
            <SelectItem value="LOW">Низкий</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Отменить"
            onClick={() => setIsOpen(false)}
            disabled={isSubmitting}
            className="h-8 w-8"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={isSubmitting || title.trim().length < 2}
            className="h-8 px-3 text-xs"
          >
            Добавить
          </Button>
        </div>
      </div>
    </form>
  );
}
