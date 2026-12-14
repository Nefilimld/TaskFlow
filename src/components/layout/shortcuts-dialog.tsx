"use client";

import { Keyboard } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const SHORTCUT_ITEMS: ReadonlyArray<{
  keys: string[];
  description: string;
}> = [
  { keys: ["Ctrl", "K"], description: "Открыть палитру команд и поиск задач" },
  { keys: ["C"], description: "Создать новую задачу в активном проекте" },
  { keys: ["/"], description: "Перевести фокус в строку поиска" },
  { keys: ["1"], description: "Перейти на Kanban-доску" },
  { keys: ["2"], description: "Перейти в Список / Таблицу" },
  { keys: ["3"], description: "Перейти в Календарь дедлайнов" },
  { keys: ["4"], description: "Перейти в Статистику" },
  { keys: ["?"], description: "Показать список горячих клавиш" },
  { keys: ["Esc"], description: "Закрыть палитру команд или боковую панель" },
];

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-[var(--color-accent)]" />
            Горячие клавиши
          </DialogTitle>
          <DialogDescription>
            Быстрая навигация по рабочему пространству с клавиатуры. Одиночные
            клавиши работают вне полей ввода.
          </DialogDescription>
        </DialogHeader>

        <div className="divide-y divide-[var(--color-border)] overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-column)]">
          {SHORTCUT_ITEMS.map((item) => (
            <div
              key={item.description}
              className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-xs"
            >
              <span className="text-[var(--color-secondary-foreground)]">
                {item.description}
              </span>
              <span className="flex shrink-0 items-center gap-1">
                {item.keys.map((keyLabel) => (
                  <kbd
                    key={keyLabel}
                    className="inline-flex min-w-[24px] items-center justify-center rounded-md border border-[var(--color-border-strong)] bg-[var(--color-surface-1)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--color-foreground)]"
                  >
                    {keyLabel}
                  </kbd>
                ))}
              </span>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
