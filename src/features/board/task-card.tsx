"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { format, isPast, isToday } from "date-fns";
import { ru } from "date-fns/locale";
import { Calendar, MessageSquare, Paperclip } from "lucide-react";
import { AvatarStack } from "@/components/ui/avatar-stack";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { TagBadge } from "@/components/ui/tag-badge";
import { cn } from "@/lib/utils";
import type { BoardTaskCardDto } from "@/types/board";

export function TaskCardView({
  task,
  projectKey,
  columnIsDone,
  isOverlay = false,
  onClick,
}: {
  task: BoardTaskCardDto;
  projectKey: string;
  columnIsDone: boolean;
  isOverlay?: boolean;
  onClick?: () => void;
}) {
  const dueDateObj = task.dueDate ? new Date(task.dueDate) : null;
  const isCompleted = Boolean(task.completedAt) || columnIsDone;
  const isOverdue =
    !isCompleted &&
    dueDateObj !== null &&
    isPast(dueDateObj) &&
    !isToday(dueDateObj);
  const isDueToday = !isCompleted && dueDateObj !== null && isToday(dueDateObj);

  const visibleTags = task.tags.slice(0, 2);
  const hiddenTagCount = task.tags.length - visibleTags.length;

  const progressPercent =
    task.subtaskTotal > 0
      ? Math.round((task.subtaskCompleted / task.subtaskTotal) * 100)
      : 0;

  return (
    <article
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        "card-interactive group select-none overflow-hidden p-3.5 text-left",
        onClick && "cursor-pointer",
        isOverlay &&
          "rotate-[1.5deg] scale-[1.02] border-[var(--color-accent-border)] shadow-[var(--shadow-drag)]"
      )}
    >
      {task.coverUrl && (
        <div className="-mx-3.5 -mt-3.5 mb-3 overflow-hidden border-b border-[var(--color-border)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- локальные и защищённые cookie-авторизацией URL вложений */}
          <img
            src={task.coverUrl}
            alt={task.title}
            draggable={false}
            className="aspect-[16/9] w-full object-cover"
          />
        </div>
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <PriorityBadge priority={task.priority} />
          {visibleTags.map((tag) => (
            <TagBadge key={tag.id} name={tag.name} color={tag.color} />
          ))}
          {hiddenTagCount > 0 && (
            <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-2)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-muted-foreground)] tabular-nums">
              +{hiddenTagCount}
            </span>
          )}
        </div>
        <span className="shrink-0 font-mono text-[11px] text-[var(--color-subtle-foreground)] tabular-nums">
          {projectKey}-{task.number}
        </span>
      </div>

      <h3 className="mt-2.5 line-clamp-2 text-sm font-semibold leading-snug text-[var(--color-foreground)] transition-colors group-hover:text-[var(--color-accent)]">
        {task.title}
      </h3>

      {task.description && (
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
          {task.description}
        </p>
      )}

      {task.subtaskTotal > 0 && (
        <div className="mt-3 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
            <span>Подзадачи</span>
            <span className="font-medium text-[var(--color-secondary-foreground)]">
              {task.subtaskCompleted}/{task.subtaskTotal}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-3)]">
            <div
              className="h-full rounded-full bg-[var(--color-accent)] transition-[width] duration-200 ease-[var(--ease-out)]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[var(--color-border)] pt-2.5">
        <AvatarStack
          size="sm"
          maxVisible={3}
          people={task.assignees.map((person) => ({
            id: person.id,
            name: person.name,
            image: person.image,
            subtitle: person.title,
          }))}
        />

        <div className="ml-auto flex items-center gap-2.5 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
          {dueDateObj && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium",
                isOverdue
                  ? "border-[var(--color-due-overdue-border)] bg-[var(--color-due-overdue-bg)] text-[var(--color-due-overdue-text)]"
                  : isDueToday
                    ? "border-[var(--color-due-today-border)] bg-[var(--color-due-today-bg)] text-[var(--color-due-today-text)]"
                    : isCompleted
                      ? "border-[var(--color-due-done-border)] bg-[var(--color-due-done-bg)] text-[var(--color-due-done-text)]"
                      : "border-[var(--color-due-upcoming-border)] bg-[var(--color-due-upcoming-bg)] text-[var(--color-due-upcoming-text)]"
              )}
            >
              <Calendar className="h-3 w-3" />
              {isDueToday
                ? "Сегодня"
                : format(dueDateObj, "d MMM", { locale: ru })}
            </span>
          )}

          <span className="inline-flex items-center gap-1">
            <MessageSquare className="h-3.5 w-3.5" />
            {task.commentCount}
          </span>

          <span className="inline-flex items-center gap-1">
            <Paperclip className="h-3.5 w-3.5" />
            {task.attachmentCount}
          </span>
        </div>
      </div>
    </article>
  );
}

export function SortableTaskCard({
  task,
  projectKey,
  columnIsDone,
  canDrag,
  onOpen,
}: {
  task: BoardTaskCardDto;
  projectKey: string;
  columnIsDone: boolean;
  canDrag: boolean;
  onOpen: (task: BoardTaskCardDto) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    disabled: !canDrag,
    data: {
      type: "task",
      task,
      columnId: task.columnId,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className="rounded-xl border border-dashed border-[var(--color-accent-border)] bg-[var(--color-accent-soft)]/35 opacity-40"
      >
        <div className="invisible pointer-events-none">
          <TaskCardView
            task={task}
            projectKey={projectKey}
            columnIsDone={columnIsDone}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...(canDrag ? listeners : {})}
      className={cn(canDrag && "touch-none")}
    >
      <TaskCardView
        task={task}
        projectKey={projectKey}
        columnIsDone={columnIsDone}
        onClick={() => onOpen(task)}
      />
    </div>
  );
}
