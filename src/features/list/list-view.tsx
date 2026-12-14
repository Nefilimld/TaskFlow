"use client";

import type { TaskPriority } from "@prisma/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, isPast, isToday } from "date-fns";
import { ru } from "date-fns/locale";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  Layers,
  ListChecks,
  Plus,
  Users,
  X,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AnimatedBackground } from "@/components/motion-primitives/animated-background";
import { QuickTaskDialog } from "@/components/layout/quick-task-dialog";
import { AvatarStack } from "@/components/ui/avatar-stack";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { PriorityBadge } from "@/components/ui/priority-badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TagBadge } from "@/components/ui/tag-badge";
import { ViewTransition } from "@/components/ui/view-transition";
import { BoardFilters } from "@/features/board/board-filters";
import { TaskDetailDrawer } from "@/features/task-detail/task-detail-drawer";
import { useBoardFilters } from "@/hooks/use-board-filters";
import { filterBoardColumns } from "@/lib/board/filters";
import { createMutationHeaders } from "@/lib/realtime-client";
import { cn } from "@/lib/utils";
import type {
  BoardColumnDto,
  BoardTagDto,
  BoardTaskCardDto,
  ProjectBoardSnapshot,
} from "@/types/board";

type SortField = "position" | "title" | "priority" | "dueDate";
type SortDirection = "asc" | "desc";
type GroupByMode = "status" | "priority" | "assignee";

const GROUP_BY_OPTIONS: ReadonlyArray<{ value: GroupByMode; label: string }> = [
  { value: "status", label: "По статусу" },
  { value: "priority", label: "По приоритету" },
  { value: "assignee", label: "По исполнителю" },
];

const PRIORITY_GROUPS: ReadonlyArray<{
  key: TaskPriority;
  title: string;
  color: string;
}> = [
  { key: "CRITICAL", title: "Критический", color: "#F87171" },
  { key: "HIGH", title: "Высокий", color: "#FB923C" },
  { key: "MEDIUM", title: "Средний", color: "#F59E0B" },
  { key: "LOW", title: "Низкий", color: "#34D399" },
];

interface DisplayGroup {
  id: string;
  title: string;
  color: string;
  wipLimit: number | null;
  quickCreateColumnId: string | null;
  tasks: BoardTaskCardDto[];
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

function sortTasksList(
  tasks: ReadonlyArray<BoardTaskCardDto>,
  field: SortField,
  direction: SortDirection
): BoardTaskCardDto[] {
  if (field === "position") {
    return [...tasks].sort((a, b) => a.position - b.position);
  }

  const factor = direction === "asc" ? 1 : -1;
  return [...tasks].sort((a, b) => {
    if (field === "title") {
      return a.title.localeCompare(b.title, "ru") * factor;
    }
    if (field === "priority") {
      return (
        (PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]) * factor
      );
    }
    // dueDate: задачи без срока всегда внизу
    if (!a.dueDate && !b.dueDate) return a.position - b.position;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return (
      (new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()) * factor
    );
  });
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export function ListView({
  initialData,
}: {
  initialData: ProjectBoardSnapshot;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const boardQuery = useQuery<ProjectBoardSnapshot>({
    queryKey: ["project-board", initialData.project.id],
    initialData,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const response = await fetch(`/api/projects/${initialData.project.id}`);
      const payload = (await response.json().catch(() => ({}))) as {
        data?: ProjectBoardSnapshot;
        error?: { message?: string };
      };
      if (!response.ok || !payload.data) {
        throw new Error(
          payload.error?.message ?? "Не удалось загрузить задачи"
        );
      }
      return payload.data;
    },
  });

  const snapshot = boardQuery.data;
  const [columns, setColumns] = useState<BoardColumnDto[]>(snapshot.columns);
  const [tags, setTags] = useState<BoardTagDto[]>(snapshot.tags);

  useEffect(() => {
    setColumns(snapshot.columns);
    setTags(snapshot.tags);
  }, [snapshot]);

  const { filters, setFilters, resetFilters } = useBoardFilters();
  const [groupBy, setGroupBy] = useState<GroupByMode>("status");
  const [sortField, setSortField] = useState<SortField>("position");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [quickTaskColumnId, setQuickTaskColumnId] = useState<string | null>(
    null
  );

  const urlTaskParam = searchParams.get("task");
  const [activeTaskId, setActiveTaskId] = useState<string | null>(() => {
    if (!urlTaskParam) return null;
    const match = urlTaskParam.match(/-(\d+)$/);
    const num = match ? Number(match[1]) : NaN;
    if (!Number.isFinite(num)) return null;
    for (const col of initialData.columns) {
      const found = col.tasks.find((t) => t.number === num);
      if (found) return found.id;
    }
    return null;
  });

  useEffect(() => {
    if (!urlTaskParam) return;
    const match = urlTaskParam.match(/-(\d+)$/);
    const num = match ? Number(match[1]) : NaN;
    if (!Number.isFinite(num)) return;
    for (const col of columns) {
      const found = col.tasks.find((t) => t.number === num);
      if (found) {
        setActiveTaskId(found.id);
        break;
      }
    }
  }, [urlTaskParam, columns]);

  const isViewer = snapshot.currentRole === "VIEWER";
  const canEdit = !isViewer;
  const canAssignAny =
    snapshot.currentRole === "ADMIN" || snapshot.currentRole === "MANAGER";

  const columnMap = useMemo(
    () => new Map(columns.map((col) => [col.id, col])),
    [columns]
  );

  const filteredColumnPairs = useMemo(
    () =>
      filterBoardColumns(
        columns,
        filters,
        snapshot.project.key,
        snapshot.currentUserId
      ),
    [columns, filters, snapshot.project.key, snapshot.currentUserId]
  );

  const flatFilteredTasks = useMemo(
    () => filteredColumnPairs.flatMap((group) => group.visibleTasks),
    [filteredColumnPairs]
  );

  const displayGroups = useMemo<DisplayGroup[]>(() => {
    if (groupBy === "priority") {
      return PRIORITY_GROUPS.map((meta) => ({
        id: `priority-${meta.key}`,
        title: meta.title,
        color: meta.color,
        wipLimit: null,
        quickCreateColumnId: null,
        tasks: sortTasksList(
          flatFilteredTasks.filter((task) => task.priority === meta.key),
          sortField,
          sortDirection
        ),
      }));
    }

    if (groupBy === "assignee") {
      const memberGroups: DisplayGroup[] = snapshot.members.map((member) => ({
        id: `assignee-${member.id}`,
        title: member.name,
        color: "#5FA6F9",
        wipLimit: null,
        quickCreateColumnId: null,
        tasks: sortTasksList(
          flatFilteredTasks.filter((task) =>
            task.assignees.some((assignee) => assignee.id === member.id)
          ),
          sortField,
          sortDirection
        ),
      }));

      const unassignedTasks = sortTasksList(
        flatFilteredTasks.filter((task) => task.assignees.length === 0),
        sortField,
        sortDirection
      );

      if (unassignedTasks.length > 0) {
        memberGroups.push({
          id: "assignee-unassigned",
          title: "Без исполнителя",
          color: "#64748B",
          wipLimit: null,
          quickCreateColumnId: null,
          tasks: unassignedTasks,
        });
      }

      return memberGroups;
    }

    return filteredColumnPairs.map(({ column, visibleTasks }) => ({
      id: column.id,
      title: column.name,
      color: column.color,
      wipLimit: column.wipLimit,
      quickCreateColumnId: column.id,
      tasks: sortTasksList(visibleTasks, sortField, sortDirection),
    }));
  }, [
    groupBy,
    filteredColumnPairs,
    flatFilteredTasks,
    snapshot.members,
    sortField,
    sortDirection,
  ]);

  const totalAll = useMemo(
    () => columns.reduce((acc, col) => acc + col.tasks.length, 0),
    [columns]
  );
  const totalVisible = flatFilteredTasks.length;

  function commitColumns(nextColumns: BoardColumnDto[]) {
    setColumns(nextColumns);
    queryClient.setQueryData<ProjectBoardSnapshot>(
      ["project-board", snapshot.project.id],
      (prev) => (prev ? { ...prev, columns: nextColumns } : prev)
    );
  }

  function cycleSort(field: Exclude<SortField, "position">) {
    if (sortField !== field) {
      setSortField(field);
      setSortDirection("asc");
      return;
    }
    if (sortDirection === "asc") {
      setSortDirection("desc");
      return;
    }
    setSortField("position");
    setSortDirection("asc");
  }

  function toggleGroup(columnId: string) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(columnId)) {
        next.delete(columnId);
      } else {
        next.add(columnId);
      }
      return next;
    });
  }

  function openTaskDrawer(task: BoardTaskCardDto) {
    setActiveTaskId(task.id);
    const params = new URLSearchParams(searchParams.toString());
    params.set("task", `${snapshot.project.key}-${task.number}`);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function closeTaskDrawer() {
    setActiveTaskId(null);
    const params = new URLSearchParams(searchParams.toString());
    if (params.has("task")) {
      params.delete("task");
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    }
  }

  async function patchTaskInline(
    task: BoardTaskCardDto,
    patch: {
      columnId?: string;
      priority?: TaskPriority;
      dueDate?: string | null;
      assigneeIds?: string[];
    }
  ) {
    if (!canEdit) return;
    const previous = columns.map((c) => ({
      ...c,
      tasks: c.tasks.map((t) => ({ ...t })),
    }));

    // Optimistic update
    let nextColumns = previous.map((c) => ({
      ...c,
      tasks: c.tasks.map((t) => ({ ...t })),
    }));

    const sourceCol = nextColumns.find((c) =>
      c.tasks.some((t) => t.id === task.id)
    );
    const targetCol = patch.columnId
      ? nextColumns.find((c) => c.id === patch.columnId)
      : sourceCol;

    if (!sourceCol || !targetCol) return;

    const updatedTask: BoardTaskCardDto = {
      ...task,
      ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
      ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate } : {}),
      ...(patch.columnId !== undefined ? { columnId: patch.columnId } : {}),
      ...(patch.assigneeIds !== undefined
        ? {
            assignees: snapshot.members
              .filter((m) => patch.assigneeIds?.includes(m.id))
              .map((m) => ({
                id: m.id,
                name: m.name,
                username: m.username,
                image: m.image,
                title: m.title,
              })),
          }
        : {}),
    };

    if (patch.columnId && patch.columnId !== sourceCol.id) {
      if (targetCol.isDone && !sourceCol.isDone) {
        updatedTask.completedAt = new Date().toISOString();
      } else if (!targetCol.isDone && sourceCol.isDone) {
        updatedTask.completedAt = null;
      }
      sourceCol.tasks = sourceCol.tasks.filter((t) => t.id !== task.id);
      updatedTask.position = targetCol.tasks.length;
      targetCol.tasks = [...targetCol.tasks, updatedTask];
    } else {
      nextColumns = nextColumns.map((col) =>
        col.id === sourceCol.id
          ? {
              ...col,
              tasks: col.tasks.map((t) => (t.id === task.id ? updatedTask : t)),
            }
          : col
      );
    }

    commitColumns(nextColumns);

    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(patch),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: { card: BoardTaskCardDto };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        commitColumns(previous);
        toast.error(payload.error?.message ?? "Не удалось обновить задачу");
        return;
      }

      if (patch.columnId) {
        router.refresh();
      }
    } catch {
      commitColumns(previous);
      toast.error("Сетевая ошибка при сохранении задачи");
    }
  }

  function renderSortIcon(field: Exclude<SortField, "position">) {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-[var(--color-subtle-foreground)]" />;
    }
    return sortDirection === "asc" ? (
      <ArrowUp className="h-3.5 w-3.5 text-[var(--color-accent)]" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[var(--color-accent)]" />
    );
  }

  return (
    <ViewTransition className="space-y-4">
      <BoardFilters
        filters={filters}
        onChange={setFilters}
        onReset={resetFilters}
        members={snapshot.members}
        tags={tags}
        totalVisible={totalVisible}
        totalAll={totalAll}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-4 py-2.5">
        <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--color-muted-foreground)]">
          <Layers className="h-3.5 w-3.5 text-[var(--color-accent)]" />
          Группировка
        </span>

        <div className="inline-flex items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] p-1">
          <AnimatedBackground
            defaultValue={groupBy}
            onValueChange={(value) => {
              if (
                value === "status" ||
                value === "priority" ||
                value === "assignee"
              ) {
                setGroupBy(value);
                setCollapsedIds(new Set());
              }
            }}
            className="rounded-lg border border-[var(--color-accent-border)] bg-[var(--color-accent-soft)]"
          >
            {GROUP_BY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                data-id={opt.value}
                type="button"
                className={cn(
                  "cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors active:scale-[0.97]",
                  groupBy === opt.value
                    ? "text-[var(--color-foreground)]"
                    : "text-[var(--color-secondary-foreground)] hover:text-[var(--color-foreground)]"
                )}
              >
                {opt.label}
              </button>
            ))}
          </AnimatedBackground>
        </div>
      </div>

      {totalVisible === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="Задачи не найдены"
          description={
            totalAll === 0
              ? "В этом проекте пока нет задач. Создайте первую задачу с помощью кнопки вверху."
              : "По текущим фильтрам ничего не найдено. Попробуйте сбросить ограничения."
          }
          action={
            totalAll > 0 ? (
              <Button type="button" variant="outline" onClick={resetFilters}>
                Сбросить фильтры
              </Button>
            ) : undefined
          }
        />
      ) : (
        <section className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-column)] text-xs font-semibold text-[var(--color-muted-foreground)]">
                  <th className="w-24 px-4 py-3">Ключ</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => cycleSort("title")}
                      className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--color-foreground)] cursor-pointer"
                    >
                      Задача
                      {renderSortIcon("title")}
                    </button>
                  </th>
                  <th className="w-44 px-3 py-3">Статус</th>
                  <th className="w-40 px-3 py-3">
                    <button
                      type="button"
                      onClick={() => cycleSort("priority")}
                      className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--color-foreground)] cursor-pointer"
                    >
                      Приоритет
                      {renderSortIcon("priority")}
                    </button>
                  </th>
                  <th className="w-40 px-3 py-3">Исполнители</th>
                  <th className="w-48 px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => cycleSort("dueDate")}
                      className="ml-auto inline-flex items-center gap-1.5 transition-colors hover:text-[var(--color-foreground)] cursor-pointer"
                    >
                      Дедлайн
                      {renderSortIcon("dueDate")}
                    </button>
                  </th>
                </tr>
              </thead>

              {displayGroups.map((group) => {
                const { tasks } = group;
                if (
                  tasks.length === 0 &&
                  (totalVisible !== totalAll || groupBy !== "status")
                ) {
                  return null;
                }
                const isCollapsed = collapsedIds.has(group.id);

                return (
                  <tbody
                    key={group.id}
                    className="divide-y divide-[var(--color-border)] border-b border-[var(--color-border)] last:border-b-0"
                  >
                    {/* Заголовок группы */}
                    <tr className="bg-[var(--color-column)]/70">
                      <td colSpan={6} className="px-4 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => toggleGroup(group.id)}
                            className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-foreground)] cursor-pointer"
                          >
                            {isCollapsed ? (
                              <ChevronRight className="h-3.5 w-3.5 text-[var(--color-muted-foreground)]" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 text-[var(--color-muted-foreground)]" />
                            )}
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: group.color }}
                            />
                            <span>{group.title}</span>
                            <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-2)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-secondary-foreground)] tabular-nums">
                              {tasks.length}
                              {group.wipLimit ? `/${group.wipLimit}` : ""}
                            </span>
                          </button>

                          {canEdit && group.quickCreateColumnId && (
                            <button
                              type="button"
                              onClick={() =>
                                setQuickTaskColumnId(group.quickCreateColumnId)
                              }
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Добавить
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>

                    {!isCollapsed && tasks.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-4 text-center text-xs text-[var(--color-subtle-foreground)]"
                        >
                          В этой группе пока нет задач
                        </td>
                      </tr>
                    )}

                    {!isCollapsed &&
                      tasks.map((task) => {
                        const dueDateObj = task.dueDate
                          ? new Date(task.dueDate)
                          : null;
                        const taskColumn = columnMap.get(task.columnId);
                        const columnIsDone = Boolean(taskColumn?.isDone);
                        const isCompleted =
                          Boolean(task.completedAt) || columnIsDone;
                        const isOverdue =
                          !isCompleted &&
                          dueDateObj !== null &&
                          isPast(dueDateObj) &&
                          !isToday(dueDateObj);
                        const isDueToday =
                          !isCompleted &&
                          dueDateObj !== null &&
                          isToday(dueDateObj);

                        const firstTag = task.tags[0];
                        const extraTagsCount = task.tags.length - 1;

                        return (
                          <tr
                            key={`${group.id}-${task.id}`}
                            className="transition-colors hover:bg-[var(--color-surface-2)]/55"
                          >
                            <td className="px-4 py-3 font-mono text-xs text-[var(--color-subtle-foreground)] tabular-nums">
                              {snapshot.project.key}-{task.number}
                            </td>

                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openTaskDrawer(task)}
                                  className="text-left font-medium text-[var(--color-foreground)] transition-colors hover:text-[var(--color-accent)] cursor-pointer"
                                >
                                  {task.title}
                                </button>

                                {firstTag && (
                                  <TagBadge
                                    name={firstTag.name}
                                    color={firstTag.color}
                                  />
                                )}
                                {extraTagsCount > 0 && (
                                  <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-2)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-muted-foreground)] tabular-nums">
                                    +{extraTagsCount}
                                  </span>
                                )}
                                {task.subtaskTotal > 0 && (
                                  <span className="rounded-md bg-[var(--color-column)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                                    {task.subtaskCompleted}/{task.subtaskTotal}
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Inline статус (колонка) */}
                            <td className="px-3 py-2.5">
                              {canEdit ? (
                                <Select
                                  value={task.columnId}
                                  onValueChange={(value) =>
                                    void patchTaskInline(task, {
                                      columnId: value,
                                    })
                                  }
                                >
                                  <SelectTrigger className="h-8 text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {columns.map((col) => (
                                      <SelectItem key={col.id} value={col.id}>
                                        <span className="inline-flex items-center gap-2">
                                          <span
                                            className="h-2 w-2 rounded-full"
                                            style={{
                                              backgroundColor: col.color,
                                            }}
                                          />
                                          {col.name}
                                        </span>
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <span className="inline-flex items-center gap-2 text-xs text-[var(--color-secondary-foreground)]">
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{
                                      backgroundColor:
                                        taskColumn?.color ?? "#5FA6F9",
                                    }}
                                  />
                                  {taskColumn?.name ?? "Без статуса"}
                                </span>
                              )}
                            </td>

                            {/* Inline приоритет */}
                            <td className="px-3 py-2.5">
                              {canEdit ? (
                                <Select
                                  value={task.priority}
                                  onValueChange={(value) =>
                                    void patchTaskInline(task, {
                                      priority: value as TaskPriority,
                                    })
                                  }
                                >
                                  <SelectTrigger className="h-8 border-transparent bg-transparent px-1.5 shadow-none hover:border-[var(--color-border)]">
                                    <PriorityBadge priority={task.priority} />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="CRITICAL">
                                      Критический
                                    </SelectItem>
                                    <SelectItem value="HIGH">Высокий</SelectItem>
                                    <SelectItem value="MEDIUM">
                                      Средний
                                    </SelectItem>
                                    <SelectItem value="LOW">Низкий</SelectItem>
                                  </SelectContent>
                                </Select>
                              ) : (
                                <PriorityBadge priority={task.priority} />
                              )}
                            </td>

                            {/* Inline исполнители */}
                            <td className="px-3 py-2.5">
                              {canEdit ? (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <button
                                      type="button"
                                      aria-label={`Изменить исполнителей задачи ${snapshot.project.key}-${task.number}`}
                                      className="inline-flex min-h-8 items-center rounded-lg px-1.5 py-1 transition-colors hover:bg-[var(--color-surface-2)] cursor-pointer"
                                    >
                                      {task.assignees.length > 0 ? (
                                        <AvatarStack
                                          size="sm"
                                          maxVisible={3}
                                          people={task.assignees.map((u) => ({
                                            id: u.id,
                                            name: u.name,
                                            image: u.image,
                                            subtitle: u.title,
                                          }))}
                                        />
                                      ) : (
                                        <span className="inline-flex items-center gap-1 text-xs text-[var(--color-subtle-foreground)]">
                                          <Users className="h-3.5 w-3.5" />
                                          Назначить
                                        </span>
                                      )}
                                    </button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent
                                    align="start"
                                    className="w-60"
                                  >
                                    <DropdownMenuLabel>
                                      Исполнители
                                    </DropdownMenuLabel>
                                    {!canAssignAny && (
                                      <p className="px-2.5 pb-1 text-[11px] text-[var(--color-subtle-foreground)]">
                                        Участник назначает только себя
                                      </p>
                                    )}
                                    <DropdownMenuSeparator />
                                    {snapshot.members.map((member) => {
                                      const checked = task.assignees.some(
                                        (a) => a.id === member.id
                                      );
                                      const allowed =
                                        canAssignAny ||
                                        member.id === snapshot.currentUserId;

                                      return (
                                        <DropdownMenuCheckboxItem
                                          key={member.id}
                                          checked={checked}
                                          disabled={!allowed}
                                          onCheckedChange={(isChecked) => {
                                            const currentIds =
                                              task.assignees.map((a) => a.id);
                                            const nextIds = isChecked
                                              ? Array.from(
                                                  new Set([
                                                    ...currentIds,
                                                    member.id,
                                                  ])
                                                )
                                              : currentIds.filter(
                                                  (id) => id !== member.id
                                                );
                                            void patchTaskInline(task, {
                                              assigneeIds: nextIds,
                                            });
                                          }}
                                        >
                                          <span className="truncate">
                                            {member.name}
                                          </span>
                                        </DropdownMenuCheckboxItem>
                                      );
                                    })}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              ) : (
                                <AvatarStack
                                  size="sm"
                                  maxVisible={3}
                                  people={task.assignees.map((u) => ({
                                    id: u.id,
                                    name: u.name,
                                    image: u.image,
                                    subtitle: u.title,
                                  }))}
                                />
                              )}
                            </td>

                            {/* Inline дедлайн */}
                            <td className="px-4 py-2.5 text-right">
                              {canEdit ? (
                                <div className="ml-auto inline-flex items-center justify-end gap-1">
                                  <input
                                    type="date"
                                    value={toDateInputValue(task.dueDate)}
                                    aria-label={`Дедлайн задачи ${snapshot.project.key}-${task.number}`}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      void patchTaskInline(task, {
                                        dueDate: val
                                          ? new Date(
                                              `${val}T18:00:00`
                                            ).toISOString()
                                          : null,
                                      });
                                    }}
                                    className={cn(
                                      "h-8 w-[132px] rounded-lg border px-2 text-xs tabular-nums focus:border-[var(--color-accent)] focus:outline-none",
                                      isOverdue
                                        ? "border-[var(--color-due-overdue-border)] bg-[var(--color-due-overdue-bg)] text-[var(--color-due-overdue-text)]"
                                        : isDueToday
                                          ? "border-[var(--color-due-today-border)] bg-[var(--color-due-today-bg)] text-[var(--color-due-today-text)]"
                                          : "border-[var(--color-border)] bg-[var(--color-column)] text-[var(--color-secondary-foreground)]"
                                    )}
                                  />
                                  {task.dueDate && (
                                    <button
                                      type="button"
                                      aria-label="Сбросить дедлайн"
                                      onClick={() =>
                                        void patchTaskInline(task, {
                                          dueDate: null,
                                        })
                                      }
                                      className="rounded-md p-1 text-[var(--color-muted-foreground)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] cursor-pointer"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <span
                                  className={cn(
                                    "text-xs tabular-nums",
                                    isOverdue
                                      ? "font-medium text-[var(--color-due-overdue-text)]"
                                      : isDueToday
                                        ? "font-medium text-[var(--color-due-today-text)]"
                                        : "text-[var(--color-muted-foreground)]"
                                  )}
                                >
                                  {dueDateObj
                                    ? isDueToday
                                      ? "Сегодня"
                                      : format(dueDateObj, "d MMM yyyy", {
                                          locale: ru,
                                        })
                                    : "Не задан"}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                );
              })}
            </table>
          </div>
        </section>
      )}

      <TaskDetailDrawer
        taskId={activeTaskId}
        projectId={snapshot.project.id}
        projectKey={snapshot.project.key}
        workspaceId={snapshot.workspace.id}
        columns={columns}
        members={snapshot.members}
        tags={tags}
        currentUserId={snapshot.currentUserId}
        currentRole={snapshot.currentRole}
        onClose={closeTaskDrawer}
        onBoardSync={(updatedCard) => {
          const next = columns.map((col) => ({
            ...col,
            tasks: col.tasks.filter((t) => t.id !== updatedCard.id),
          }));
          const target = next.find((c) => c.id === updatedCard.columnId);
          if (target) {
            target.tasks.push(updatedCard);
            target.tasks.sort((a, b) => a.position - b.position);
          }
          commitColumns(next);
        }}
        onTaskDeleted={(deletedId, columnId) => {
          const next = columns.map((col) =>
            col.id === columnId
              ? { ...col, tasks: col.tasks.filter((t) => t.id !== deletedId) }
              : col
          );
          commitColumns(next);
          router.refresh();
        }}
        onTagCreated={(tag) => setTags((prev) => [...prev, tag])}
      />

      {canEdit && (
        <QuickTaskDialog
          projectId={snapshot.project.id}
          projectKey={snapshot.project.key}
          columns={columns}
          defaultColumnId={quickTaskColumnId ?? undefined}
          open={Boolean(quickTaskColumnId)}
          onOpenChange={(open) => {
            if (!open) setQuickTaskColumnId(null);
          }}
        />
      )}
    </ViewTransition>
  );
}
