"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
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
import { cn } from "@/lib/utils";
import type { BoardColumnDto } from "@/types/board";

const COLUMN_COLORS = [
  "#667085",
  "#38BDF8",
  "#5FA6F9",
  "#8B5CF6",
  "#F59E0B",
  "#34D399",
] as const;

export function ColumnFormDialog({
  open,
  onOpenChange,
  initialColumn,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialColumn?: BoardColumnDto | null;
  onSubmit: (payload: {
    name: string;
    color: string;
    isDone: boolean;
    wipLimit: number | null;
  }) => Promise<boolean>;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(COLUMN_COLORS[2]);
  const [isDone, setIsDone] = useState(false);
  const [wipLimitStr, setWipLimitStr] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initialColumn?.name ?? "");
      setColor(initialColumn?.color ?? COLUMN_COLORS[2]);
      setIsDone(initialColumn?.isDone ?? false);
      setWipLimitStr(
        initialColumn?.wipLimit ? String(initialColumn.wipLimit) : ""
      );
    }
  }, [open, initialColumn]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      return;
    }

    const parsedWip = wipLimitStr.trim() ? Number(wipLimitStr.trim()) : null;
    const safeWip =
      parsedWip !== null && Number.isInteger(parsedWip) && parsedWip >= 1
        ? Math.min(parsedWip, 99)
        : null;

    setIsSubmitting(true);
    const ok = await onSubmit({
      name: trimmed,
      color,
      isDone,
      wipLimit: safeWip,
    });
    setIsSubmitting(false);

    if (ok) {
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {initialColumn ? "Настройка колонки" : "Новая колонка доски"}
          </DialogTitle>
          <DialogDescription>
            Укажите название, цвет индикатора и признак завершения задач
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="col-name">Название колонки</Label>
            <Input
              id="col-name"
              placeholder="Например, Тестирование"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isSubmitting}
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="col-wip">
              WIP-лимит задач{" "}
              <span className="font-normal text-[var(--color-subtle-foreground)]">
                (необязательно)
              </span>
            </Label>
            <Input
              id="col-wip"
              type="number"
              min={1}
              max={99}
              placeholder="Без ограничения"
              value={wipLimitStr}
              onChange={(e) => setWipLimitStr(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-2">
            <Label>Цвет полосы и индикатора</Label>
            <div className="flex flex-wrap gap-2">
              {COLUMN_COLORS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-label={`Выбрать цвет ${preset}`}
                  onClick={() => setColor(preset)}
                  className={cn(
                    "h-7 w-7 rounded-full border-2 transition-transform cursor-pointer",
                    color === preset
                      ? "scale-110 border-white ring-2 ring-[var(--color-accent)]"
                      : "border-transparent opacity-80 hover:opacity-100"
                  )}
                  style={{ backgroundColor: preset }}
                />
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] px-3.5 py-2.5 text-xs text-[var(--color-secondary-foreground)]">
            <input
              type="checkbox"
              checked={isDone}
              onChange={(e) => setIsDone(e.target.checked)}
              disabled={isSubmitting}
              className="h-4 w-4 rounded accent-[var(--color-accent)]"
            />
            <span>Считать перенесённые сюда задачи завершёнными</span>
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Отмена
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || name.trim().length === 0}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Сохранение...
                </>
              ) : initialColumn ? (
                "Сохранить"
              ) : (
                "Добавить колонку"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteColumnDialog({
  column,
  otherColumns,
  open,
  onOpenChange,
  onConfirm,
}: {
  column: BoardColumnDto | null;
  otherColumns: ReadonlyArray<BoardColumnDto>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (columnId: string, moveTasksToColumnId: string | null) => Promise<boolean>;
}) {
  const [targetId, setTargetId] = useState<string>("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (open && otherColumns.length > 0) {
      setTargetId(otherColumns[0]!.id);
    }
  }, [open, otherColumns]);

  if (!column) {
    return null;
  }

  const hasTasks = column.tasks.length > 0;

  async function handleConfirm() {
    if (!column) {
      return;
    }
    setIsDeleting(true);
    const ok = await onConfirm(column.id, hasTasks ? targetId : null);
    setIsDeleting(false);
    if (ok) {
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Удалить колонку «{column.name}»?</DialogTitle>
          <DialogDescription>
            {hasTasks
              ? `В колонке сейчас ${column.tasks.length} задач. Выберите, куда их перенести перед удалением.`
              : "Пустая колонка будет удалена с доски безвозвратно."}
          </DialogDescription>
        </DialogHeader>

        {hasTasks && (
          <div className="mt-4 space-y-1.5">
            <Label>Перенести задачи в колонку</Label>
            <Select value={targetId} onValueChange={setTargetId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {otherColumns.map((col) => (
                  <SelectItem key={col.id} value={col.id}>
                    {col.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isDeleting}
          >
            Отмена
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isDeleting || (hasTasks && !targetId)}
            onClick={() => void handleConfirm()}
          >
            {isDeleting ? "Удаление..." : "Удалить колонку"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
