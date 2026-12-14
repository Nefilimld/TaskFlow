"use client";

import type { TaskPriority } from "@prisma/client";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createMutationHeaders } from "@/lib/realtime-client";
import { quickCreateTaskSchema } from "@/lib/validations/workspace";

export interface QuickTaskColumnOption {
  id: string;
  name: string;
  color: string;
}

export function QuickTaskDialog({
  projectId,
  projectKey,
  columns,
  open,
  onOpenChange,
  defaultColumnId,
  defaultDueDate,
}: {
  projectId: string;
  projectKey: string;
  columns: ReadonlyArray<QuickTaskColumnOption>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultColumnId?: string;
  defaultDueDate?: string | null;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [columnId, setColumnId] = useState(
    defaultColumnId ?? columns[0]?.id ?? ""
  );
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [dueDate, setDueDate] = useState<string>(defaultDueDate ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setColumnId(defaultColumnId ?? columns[0]?.id ?? "");
      setDueDate(defaultDueDate ?? "");
      setErrorMessage(null);
    }
  }, [open, defaultColumnId, defaultDueDate, columns]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const parsed = quickCreateTaskSchema.safeParse({
      title,
      columnId,
      priority,
    });

    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? "Проверьте поля задачи"
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/projects/${projectId}/tasks`, {
        method: "POST",
        headers: createMutationHeaders({
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          ...parsed.data,
          ...(dueDate
            ? { dueDate: new Date(`${dueDate}T18:00:00`).toISOString() }
            : {}),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: { number: number; title: string };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        setErrorMessage(payload.error?.message ?? "Не удалось создать задачу");
        setIsSubmitting(false);
        return;
      }

      toast.success(
        `Задача ${projectKey}-${payload.data.number} добавлена`
      );
      setTitle("");
      setPriority("MEDIUM");
      setDueDate("");
      onOpenChange(false);
      await queryClient.invalidateQueries({
        queryKey: ["project-board", projectId],
      });
      router.refresh();
    } catch {
      setErrorMessage("Сетевая ошибка при создании задачи");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Новая задача в {projectKey}</DialogTitle>
          <DialogDescription>
            Быстрое добавление задачи в выбранную колонку проекта
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--color-priority-critical-border)] bg-[var(--color-priority-critical-bg)] px-3.5 py-2.5 text-xs text-[var(--color-priority-critical-text)]"
            >
              {errorMessage}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="quick-task-title">Заголовок задачи</Label>
            <Input
              id="quick-task-title"
              placeholder="Например, Настроить фильтр просроченных задач"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isSubmitting}
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Колонка</Label>
              <Select
                value={columnId}
                onValueChange={setColumnId}
                disabled={isSubmitting || columns.length === 0}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Выберите колонку" />
                </SelectTrigger>
                <SelectContent>
                  {columns.map((col) => (
                    <SelectItem key={col.id} value={col.id}>
                      {col.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Приоритет</Label>
              <Select
                value={priority}
                onValueChange={(value) => setPriority(value as TaskPriority)}
                disabled={isSubmitting}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CRITICAL">Критический</SelectItem>
                  <SelectItem value="HIGH">Высокий</SelectItem>
                  <SelectItem value="MEDIUM">Средний</SelectItem>
                  <SelectItem value="LOW">Низкий</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="quick-task-due">
              Дедлайн{" "}
              <span className="font-normal text-[var(--color-subtle-foreground)]">
                (необязательно)
              </span>
            </Label>
            <Input
              id="quick-task-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              disabled={isSubmitting}
              className="tabular-nums"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Отмена
            </Button>
            <Button type="submit" disabled={isSubmitting || !columnId}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Сохранение...
                </>
              ) : (
                "Создать задачу"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
