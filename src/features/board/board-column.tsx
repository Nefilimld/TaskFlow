"use client";

import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { TaskPriority } from "@prisma/client";
import { GripVertical, MoreVertical, Pencil, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { QuickAddTask } from "@/features/board/quick-add-task";
import { SortableTaskCard } from "@/features/board/task-card";
import { cn } from "@/lib/utils";
import type { BoardColumnDto, BoardTaskCardDto } from "@/types/board";

export function BoardColumn({
  column,
  visibleTasks,
  projectKey,
  canManageColumns,
  canCreateTask,
  canDragTasks,
  canDragColumn,
  canDeleteColumn,
  onOpenTask,
  onQuickCreateTask,
  onEditColumn,
  onDeleteColumn,
}: {
  column: BoardColumnDto;
  visibleTasks: ReadonlyArray<BoardTaskCardDto>;
  projectKey: string;
  canManageColumns: boolean;
  canCreateTask: boolean;
  canDragTasks: boolean;
  canDragColumn: boolean;
  canDeleteColumn: boolean;
  onOpenTask: (task: BoardTaskCardDto) => void;
  onQuickCreateTask: (payload: {
    columnId: string;
    title: string;
    priority: TaskPriority;
  }) => Promise<boolean>;
  onEditColumn: (column: BoardColumnDto) => void;
  onDeleteColumn: (column: BoardColumnDto) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: column.id,
    disabled: !canDragColumn,
    data: {
      type: "column",
      columnId: column.id,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isWipExceeded =
    column.wipLimit !== null && column.tasks.length > column.wipLimit;

  return (
    <section
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex w-[312px] shrink-0 flex-col rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] p-3",
        isDragging && "opacity-55 ring-2 ring-[var(--color-accent-border)]"
      )}
    >
      {/* Заголовок колонки с цветной вертикальной полосой (Task Manager AI) */}
      <div className="relative mb-3 flex items-center justify-between gap-2 pl-3 pr-0.5">
        <span
          className="absolute left-0 top-0.5 bottom-0.5 w-[3px] rounded-full"
          style={{ backgroundColor: column.color }}
          aria-hidden="true"
        />

        <div className="flex min-w-0 items-center gap-2">
          {canDragColumn && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`Перетащить колонку ${column.name}`}
              className="touch-none rounded-md p-0.5 text-[var(--color-subtle-foreground)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] cursor-grab active:cursor-grabbing"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
          )}
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: column.color }}
          />
          <h2 className="truncate text-sm font-semibold text-[var(--color-foreground)]">
            {column.name}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <span
            className={cn(
              "rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums",
              isWipExceeded
                ? "border-[var(--color-priority-high-border)] bg-[var(--color-priority-high-bg)] text-[var(--color-priority-high-text)]"
                : "border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-secondary-foreground)]"
            )}
          >
            {visibleTasks.length}
            {column.wipLimit ? `/${column.wipLimit}` : ""}
          </span>

          {canManageColumns && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`Действия с колонкой ${column.name}`}
                  className="rounded-lg p-1 text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] cursor-pointer"
                >
                  <MoreVertical className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEditColumn(column)}>
                  <Pencil className="h-3.5 w-3.5" />
                  Настроить колонку
                </DropdownMenuItem>
                {canDeleteColumn && (
                  <DropdownMenuItem
                    onClick={() => onDeleteColumn(column)}
                    className="text-[var(--color-priority-critical-text)] focus:text-[var(--color-priority-critical-text)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Удалить колонку
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <SortableContext
        items={visibleTasks.map((task) => task.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex min-h-[76px] flex-1 flex-col gap-3">
          {visibleTasks.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-[var(--color-border)] px-3 py-6 text-center text-xs text-[var(--color-subtle-foreground)]">
              Перетащите задачу сюда
            </div>
          ) : (
            visibleTasks.map((task) => (
              <SortableTaskCard
                key={task.id}
                task={task}
                projectKey={projectKey}
                columnIsDone={column.isDone}
                canDrag={canDragTasks}
                onOpen={onOpenTask}
              />
            ))
          )}
        </div>
      </SortableContext>

      {canCreateTask && (
        <QuickAddTask columnId={column.id} onCreate={onQuickCreateTask} />
      )}
    </section>
  );
}
