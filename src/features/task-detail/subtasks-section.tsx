"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, GripVertical, Loader2, Plus, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createMutationHeaders } from "@/lib/realtime-client";
import { cn } from "@/lib/utils";
import type { SubtaskDto } from "@/types/board";

function SortableSubtaskRow({
  subtask,
  canEdit,
  onToggle,
  onRename,
  onDelete,
}: {
  subtask: SubtaskDto;
  canEdit: boolean;
  onToggle: (subtask: SubtaskDto) => void;
  onRename: (subtask: SubtaskDto, nextTitle: string) => void;
  onDelete: (subtask: SubtaskDto) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: subtask.id,
    disabled: !canEdit,
  });

  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(subtask.title);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  function commitRename() {
    setEditing(false);
    const trimmed = draftTitle.trim();
    if (!trimmed || trimmed === subtask.title) {
      setDraftTitle(subtask.title);
      return;
    }
    onRename(subtask, trimmed);
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] px-2.5 py-2 transition-colors",
        isDragging && "opacity-60 border-[var(--color-accent-border)]"
      )}
    >
      {canEdit && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Перетащить подзадачу"
          className="touch-none rounded p-0.5 text-[var(--color-subtle-foreground)] hover:text-[var(--color-foreground)] cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      )}

      <button
        type="button"
        disabled={!canEdit}
        onClick={() => onToggle(subtask)}
        aria-label={
          subtask.isCompleted
            ? `Отметить «${subtask.title}» невыполненной`
            : `Выполнить «${subtask.title}»`
        }
        className={cn(
          "flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-colors",
          canEdit ? "cursor-pointer" : "cursor-not-allowed opacity-70",
          subtask.isCompleted
            ? "border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-foreground)]"
            : "border-[var(--color-border-strong)] bg-[var(--color-surface-1)]"
        )}
      >
        {subtask.isCompleted && <Check className="h-3 w-3" strokeWidth={2.6} />}
      </button>

      {editing && canEdit ? (
        <input
          type="text"
          autoFocus
          value={draftTitle}
          onChange={(e) => setDraftTitle(e.target.value)}
          onBlur={commitRename}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              commitRename();
            } else if (e.key === "Escape") {
              setDraftTitle(subtask.title);
              setEditing(false);
            }
          }}
          className="min-w-0 flex-1 rounded-md border border-[var(--color-accent)] bg-[var(--color-surface-1)] px-2 py-0.5 text-xs text-[var(--color-foreground)] focus:outline-none"
        />
      ) : (
        <span
          onClick={() => {
            if (canEdit) {
              setDraftTitle(subtask.title);
              setEditing(true);
            }
          }}
          className={cn(
            "min-w-0 flex-1 text-xs leading-snug",
            canEdit && "cursor-text",
            subtask.isCompleted
              ? "text-[var(--color-muted-foreground)] line-through"
              : "text-[var(--color-foreground)]"
          )}
        >
          {subtask.title}
        </span>
      )}

      {canEdit && (
        <button
          type="button"
          onClick={() => onDelete(subtask)}
          aria-label={`Удалить подзадачу ${subtask.title}`}
          className="rounded-md p-1 text-[var(--color-subtle-foreground)] opacity-0 transition-opacity hover:bg-[var(--color-surface-2)] hover:text-[var(--color-priority-critical-text)] group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function SubtasksSection({
  taskId,
  taskTitle,
  taskDescription,
  projectContext,
  subtasks,
  canEdit,
  onSubtasksChange,
  onRefreshActivity,
}: {
  taskId: string;
  taskTitle?: string;
  taskDescription?: string | null;
  projectContext?: string;
  subtasks: SubtaskDto[];
  canEdit: boolean;
  onSubtasksChange: (
    nextSubtasks: SubtaskDto[],
    counts: { subtaskTotal: number; subtaskCompleted: number }
  ) => void;
  onRefreshActivity: () => void;
}) {
  const [newTitle, setNewTitle] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [isSavingAi, setIsSavingAi] = useState(false);
  const [aiSource, setAiSource] = useState<"gemini" | "openai" | "heuristic" | null>(
    null
  );
  const [aiSuggestions, setAiSuggestions] = useState<Array<{
    id: string;
    title: string;
    selected: boolean;
  }> | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const total = subtasks.length;
  const completed = subtasks.filter((s) => s.isCompleted).length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  function emitUpdate(next: SubtaskDto[]) {
    onSubtasksChange(next, {
      subtaskTotal: next.length,
      subtaskCompleted: next.filter((s) => s.isCompleted).length,
    });
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed || !canEdit) {
      return;
    }

    setIsAdding(true);
    try {
      const response = await fetch(`/api/tasks/${taskId}/subtasks`, {
        method: "POST",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ title: trimmed }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: {
          created: SubtaskDto[];
          subtaskTotal: number;
          subtaskCompleted: number;
        };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(payload.error?.message ?? "Не удалось добавить подзадачу");
        return;
      }

      const next = [...subtasks, ...payload.data.created];
      onSubtasksChange(next, {
        subtaskTotal: payload.data.subtaskTotal,
        subtaskCompleted: payload.data.subtaskCompleted,
      });
      setNewTitle("");
      onRefreshActivity();
    } catch {
      toast.error("Сетевая ошибка при добавлении подзадачи");
    } finally {
      setIsAdding(false);
    }
  }

  async function handleToggle(target: SubtaskDto) {
    if (!canEdit) return;
    const prev = subtasks;
    const nextCompleted = !target.isCompleted;
    const optimistic = subtasks.map((item) =>
      item.id === target.id ? { ...item, isCompleted: nextCompleted } : item
    );
    emitUpdate(optimistic);

    try {
      const response = await fetch(`/api/subtasks/${target.id}`, {
        method: "PATCH",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ isCompleted: nextCompleted }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        emitUpdate(prev);
        toast.error(payload.error?.message ?? "Не удалось обновить подзадачу");
        return;
      }
      onRefreshActivity();
    } catch {
      emitUpdate(prev);
      toast.error("Сетевая ошибка при обновлении подзадачи");
    }
  }

  async function handleRename(target: SubtaskDto, nextTitle: string) {
    if (!canEdit) return;
    const prev = subtasks;
    const optimistic = subtasks.map((item) =>
      item.id === target.id ? { ...item, title: nextTitle } : item
    );
    emitUpdate(optimistic);

    try {
      const response = await fetch(`/api/subtasks/${target.id}`, {
        method: "PATCH",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ title: nextTitle }),
      });
      if (!response.ok) {
        emitUpdate(prev);
        toast.error("Не удалось переименовать подзадачу");
      }
    } catch {
      emitUpdate(prev);
      toast.error("Сетевая ошибка при сохранении");
    }
  }

  async function handleDelete(target: SubtaskDto) {
    if (!canEdit) return;
    const prev = subtasks;
    const optimistic = subtasks.filter((item) => item.id !== target.id);
    emitUpdate(optimistic);

    try {
      const response = await fetch(`/api/subtasks/${target.id}`, {
        method: "DELETE",
        headers: createMutationHeaders(),
      });
      if (!response.ok) {
        emitUpdate(prev);
        toast.error("Не удалось удалить подзадачу");
        return;
      }
      onRefreshActivity();
    } catch {
      emitUpdate(prev);
      toast.error("Сетевая ошибка при удалении подзадачи");
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    if (!canEdit) return;
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = subtasks.findIndex((item) => item.id === active.id);
    const newIndex = subtasks.findIndex((item) => item.id === over.id);
    if (oldIndex < 0 || newIndex < 0) {
      return;
    }

    const prev = subtasks;
    const reordered = arrayMove(subtasks, oldIndex, newIndex).map(
      (item, idx) => ({ ...item, position: idx })
    );
    emitUpdate(reordered);

    try {
      const response = await fetch(`/api/tasks/${taskId}/subtasks/reorder`, {
        method: "PATCH",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          orderedSubtaskIds: reordered.map((s) => s.id),
        }),
      });
      if (!response.ok) {
        emitUpdate(prev);
        toast.error("Не удалось сохранить порядок подзадач");
      }
    } catch {
      emitUpdate(prev);
      toast.error("Сетевая ошибка при сортировке подзадач");
    }
  }

  async function handleGenerateAi() {
    if (!canEdit || isGeneratingAi) return;
    setIsGeneratingAi(true);
    try {
      const response = await fetch("/api/ai/subtasks", {
        method: "POST",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          taskId,
          title: taskTitle,
          description: taskDescription,
          projectContext,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: {
          suggestions: string[];
          source: "gemini" | "openai" | "heuristic";
        };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(
          payload.error?.message ?? "Не удалось сгенерировать подзадачи"
        );
        return;
      }

      if (payload.data.suggestions.length === 0) {
        toast.info("Новые уникальные подзадачи не найдены");
        return;
      }

      setAiSource(payload.data.source);
      setAiSuggestions(
        payload.data.suggestions.map((text, index) => ({
          id: `ai-sug-${Date.now()}-${index}`,
          title: text,
          selected: true,
        }))
      );
    } catch {
      toast.error("Сетевая ошибка при обращении к AI-помощнику");
    } finally {
      setIsGeneratingAi(false);
    }
  }

  function handleToggleAiItem(itemId: string) {
    setAiSuggestions((prev) =>
      prev
        ? prev.map((item) =>
            item.id === itemId ? { ...item, selected: !item.selected } : item
          )
        : prev
    );
  }

  function handleToggleAllAiItems() {
    setAiSuggestions((prev) => {
      if (!prev) return prev;
      const allSelected = prev.every((item) => item.selected);
      return prev.map((item) => ({ ...item, selected: !allSelected }));
    });
  }

  async function handleApplyAiSuggestions() {
    if (!canEdit || !aiSuggestions || isSavingAi) return;
    const selectedItems = aiSuggestions
      .filter((item) => item.selected)
      .map((item) => item.title.trim())
      .filter(Boolean);

    if (selectedItems.length === 0) {
      return;
    }

    setIsSavingAi(true);
    try {
      const response = await fetch(`/api/tasks/${taskId}/subtasks`, {
        method: "POST",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ items: selectedItems }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: {
          created: SubtaskDto[];
          subtaskTotal: number;
          subtaskCompleted: number;
        };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(
          payload.error?.message ?? "Не удалось добавить выбранные подзадачи"
        );
        return;
      }

      const next = [...subtasks, ...payload.data.created];
      onSubtasksChange(next, {
        subtaskTotal: payload.data.subtaskTotal,
        subtaskCompleted: payload.data.subtaskCompleted,
      });
      setAiSuggestions(null);
      setAiSource(null);
      onRefreshActivity();
      toast.success(`Добавлено подзадач: ${payload.data.created.length}`);
    } catch {
      toast.error("Сетевая ошибка при сохранении подзадач");
    } finally {
      setIsSavingAi(false);
    }
  }

  const selectedAiCount =
    aiSuggestions?.filter((item) => item.selected).length ?? 0;
  const allAiSelected =
    Boolean(aiSuggestions?.length) &&
    Boolean(aiSuggestions?.every((item) => item.selected));

  const aiSourceLabel =
    aiSource === "gemini"
      ? "Gemini AI"
      : aiSource === "openai"
        ? "OpenAI"
        : "Умный разбор";

  return (
    <section className="space-y-3 border-t border-[var(--color-border)] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
            Подзадачи
          </h3>
          <span className="rounded-full bg-[var(--color-surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-secondary-foreground)] tabular-nums">
            {completed}/{total} ({pct}%)
          </span>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => void handleGenerateAi()}
            disabled={isGeneratingAi || isSavingAi}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-accent)] transition-all hover:brightness-110 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60"
          >
            {isGeneratingAi ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {isGeneratingAi ? "Анализируем..." : "Разбить с AI"}
          </button>
        )}
      </div>

      {isGeneratingAi && (
        <div className="space-y-2 rounded-xl border border-[var(--color-accent-border)] bg-[var(--color-surface-2)] p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-accent)]">
            <Sparkles className="h-3.5 w-3.5 animate-pulse" />
            Подбираем практичные шаги декомпозиции...
          </div>
          <div className="space-y-2 pt-1">
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="h-8 w-full animate-pulse rounded-lg bg-[var(--color-surface-3)]"
              />
            ))}
          </div>
        </div>
      )}

      {!isGeneratingAi && aiSuggestions && (
        <div className="space-y-3 rounded-xl border border-[var(--color-accent-border)] bg-[var(--color-surface-2)] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-[var(--color-accent)]" />
              <span className="text-xs font-semibold text-[var(--color-foreground)]">
                Предложения AI
              </span>
              <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-1)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-muted-foreground)]">
                {aiSourceLabel}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleAllAiItems}
                className="cursor-pointer text-[11px] font-medium text-[var(--color-secondary-foreground)] hover:text-[var(--color-foreground)]"
              >
                {allAiSelected ? "Снять все" : "Выбрать все"}
              </button>
              <button
                type="button"
                onClick={() => void handleGenerateAi()}
                title="Сгенерировать заново"
                className="cursor-pointer rounded-lg p-1 text-[var(--color-muted-foreground)] hover:bg-[var(--color-surface-3)] hover:text-[var(--color-foreground)]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {aiSuggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                role="checkbox"
                aria-checked={item.selected}
                onClick={() => handleToggleAiItem(item.id)}
                className={cn(
                  "flex w-full cursor-pointer items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors",
                  item.selected
                    ? "border-[var(--color-accent-border)] bg-[var(--color-accent-soft)]/60 text-[var(--color-foreground)]"
                    : "border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-muted-foreground)] hover:border-[var(--color-border-strong)]"
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                    item.selected
                      ? "border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-foreground)]"
                      : "border-[var(--color-border-strong)] bg-transparent"
                  )}
                >
                  {item.selected && <Check className="h-3 w-3 stroke-[2.5]" />}
                </span>
                <span className="leading-snug">{item.title}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isSavingAi}
              onClick={() => {
                setAiSuggestions(null);
                setAiSource(null);
              }}
              className="h-8 rounded-lg px-3 text-xs"
            >
              Отмена
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={selectedAiCount === 0 || isSavingAi}
              onClick={() => void handleApplyAiSuggestions()}
              className="h-8 rounded-lg px-3 text-xs"
            >
              {isSavingAi ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Добавить выбранные ({selectedAiCount})
            </Button>
          </div>
        </div>
      )}

      {total > 0 && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-3)]">
          <div
            className="h-full rounded-full bg-[var(--color-accent)] transition-[width] duration-200 ease-[var(--ease-out)]"
            style={{ width: `${pct}%` }}
          />
        </div>
      )}

      {subtasks.length > 0 && (
        <DndContext
          id={`subtasks-dnd-${taskId}`}
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={(e) => void handleDragEnd(e)}
        >
          <SortableContext
            items={subtasks.map((s) => s.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2">
              {subtasks.map((subtask) => (
                <SortableSubtaskRow
                  key={subtask.id}
                  subtask={subtask}
                  canEdit={canEdit}
                  onToggle={(item) => void handleToggle(item)}
                  onRename={(item, title) => void handleRename(item, title)}
                  onDelete={(item) => void handleDelete(item)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {canEdit && (
        <form onSubmit={(e) => void handleAdd(e)} className="flex gap-2">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Добавить пункт чек-листа..."
            disabled={isAdding}
            className="h-9 flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] px-3 text-xs text-[var(--color-foreground)] placeholder:text-[var(--color-subtle-foreground)] focus:border-[var(--color-accent)] focus:outline-none"
          />
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            disabled={isAdding || newTitle.trim().length === 0}
            className="h-9 rounded-xl px-3 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Добавить
          </Button>
        </form>
      )}
    </section>
  );
}
