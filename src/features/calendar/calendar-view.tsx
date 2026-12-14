"use client";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import type { TaskPriority } from "@prisma/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isPast,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import { ru } from "date-fns/locale";
import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  SearchX,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AnimatedBackground } from "@/components/motion-primitives/animated-background";
import { QuickTaskDialog } from "@/components/layout/quick-task-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { ViewTransition } from "@/components/ui/view-transition";
import {
  BoardFilters,
  hasActiveBoardFilters,
} from "@/features/board/board-filters";
import { TaskDetailDrawer } from "@/features/task-detail/task-detail-drawer";
import { useBoardFilters } from "@/hooks/use-board-filters";
import { filterBoardColumns } from "@/lib/board/filters";
import { createMutationHeaders } from "@/lib/realtime-client";
import { cn, getInitials } from "@/lib/utils";
import type {
  BoardColumnDto,
  BoardTagDto,
  BoardTaskCardDto,
  ProjectBoardSnapshot,
} from "@/types/board";

type CalendarMode = "month" | "week";

interface CalendarTaskItem {
  task: BoardTaskCardDto;
  columnColor: string;
  columnName: string;
  columnIsDone: boolean;
}

const PRIORITY_STRIPE: Record<TaskPriority, string> = {
  CRITICAL: "#F87171",
  HIGH: "#FDBA74",
  MEDIUM: "#5FA6F9",
  LOW: "#34D399",
};

const WEEKDAY_NAMES = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"] as const;

function capitalizeFirst(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function buildTargetDueDateIso(
  dayKey: string,
  previousIso: string | null
): string {
  if (previousIso) {
    const prevDate = new Date(previousIso);
    if (!Number.isNaN(prevDate.getTime())) {
      const hh = String(prevDate.getHours()).padStart(2, "0");
      const mm = String(prevDate.getMinutes()).padStart(2, "0");
      return new Date(`${dayKey}T${hh}:${mm}:00`).toISOString();
    }
  }
  return new Date(`${dayKey}T18:00:00`).toISOString();
}

function CalendarTaskPillView({
  item,
  projectKey,
  compact,
  isOverlay = false,
  onClick,
}: {
  item: CalendarTaskItem;
  projectKey: string;
  compact: boolean;
  isOverlay?: boolean;
  onClick?: () => void;
}) {
  const dueObj = item.task.dueDate ? new Date(item.task.dueDate) : null;
  const isCompleted = Boolean(item.task.completedAt) || item.columnIsDone;
  const isOverdue =
    !isCompleted && dueObj !== null && isPast(dueObj) && !isToday(dueObj);

  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={(e) => {
        if (onClick) {
          e.stopPropagation();
          onClick();
        }
      }}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        "group relative flex flex-col gap-1 overflow-hidden rounded-lg border px-2.5 py-1.5 pl-3 text-left transition-colors select-none",
        onClick && "cursor-pointer",
        isOverdue
          ? "border-[var(--color-priority-critical-border)] bg-[var(--color-priority-critical-bg)]"
          : "border-[var(--color-border)] bg-[var(--color-surface-1)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-2)]",
        isCompleted && "opacity-65",
        isOverlay &&
          "rotate-[1.5deg] scale-[1.03] border-[var(--color-accent-border)] bg-[var(--color-surface-1)] shadow-[var(--shadow-drag)]"
      )}
    >
      <span
        className="absolute bottom-1 left-1 top-1 w-[3px] rounded-full"
        style={{ backgroundColor: PRIORITY_STRIPE[item.task.priority] }}
        aria-hidden="true"
      />

      <div className="flex items-center justify-between gap-1.5">
        <span className="font-mono text-[10px] text-[var(--color-subtle-foreground)] tabular-nums">
          {projectKey}-{item.task.number}
        </span>
        {isOverdue && (
          <span className="rounded bg-[var(--color-priority-critical-border)]/40 px-1 text-[9px] font-semibold text-[var(--color-priority-critical-text)]">
            Просроч.
          </span>
        )}
      </div>

      <p
        className={cn(
          "truncate text-[11px] font-medium leading-tight text-[var(--color-foreground)]",
          isCompleted && "line-through"
        )}
      >
        {item.task.title}
      </p>

      {!compact && (
        <div className="mt-0.5 flex items-center justify-between gap-1.5">
          <span className="inline-flex items-center gap-1 truncate text-[10px] text-[var(--color-muted-foreground)]">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: item.columnColor }}
            />
            <span className="truncate">{item.columnName}</span>
          </span>

          {item.task.assignees.length > 0 && (
            <div className="flex shrink-0 -space-x-1">
              {item.task.assignees.slice(0, 2).map((u) => (
                <span
                  key={u.id}
                  className="flex h-4 w-4 items-center justify-center rounded-full border border-[var(--color-surface-1)] bg-[var(--color-surface-3)] text-[8px] font-semibold text-[var(--color-accent)]"
                >
                  {getInitials(u.name)}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function DraggableCalendarTask({
  item,
  projectKey,
  compact,
  canDrag,
  onOpen,
}: {
  item: CalendarTaskItem;
  projectKey: string;
  compact: boolean;
  canDrag: boolean;
  onOpen: (task: BoardTaskCardDto) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: item.task.id,
    disabled: !canDrag,
    data: { item },
  });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...(canDrag ? listeners : {})}
      className={cn(canDrag && "touch-none", isDragging && "opacity-35")}
    >
      <CalendarTaskPillView
        item={item}
        projectKey={projectKey}
        compact={compact}
        onClick={() => onOpen(item.task)}
      />
    </div>
  );
}

function DroppableDayCell({
  day,
  dayKey,
  mode,
  isOutsideMonth,
  items,
  projectKey,
  canEdit,
  onCreateForDay,
  onOpenTask,
}: {
  day: Date;
  dayKey: string;
  mode: CalendarMode;
  isOutsideMonth: boolean;
  items: ReadonlyArray<CalendarTaskItem>;
  projectKey: string;
  canEdit: boolean;
  onCreateForDay: (dayKey: string) => void;
  onOpenTask: (task: BoardTaskCardDto) => void;
}) {
  const { isOver, setNodeRef } = useDroppable({
    id: `day:${dayKey}`,
  });

  const today = isToday(day);
  const maxVisible = mode === "month" ? 3 : items.length;
  const visibleItems = items.slice(0, maxVisible);
  const hiddenItems = items.slice(maxVisible);

  return (
    <div
      ref={setNodeRef}
      onClick={() => {
        if (canEdit) {
          onCreateForDay(dayKey);
        }
      }}
      className={cn(
        "group relative flex flex-col gap-1.5 border-b border-r border-[var(--color-border)] p-2 transition-colors",
        mode === "month" ? "min-h-[132px]" : "min-h-[340px]",
        isOutsideMonth
          ? "bg-[var(--color-sidebar)]/55"
          : "bg-[var(--color-column)]/60",
        canEdit && "cursor-pointer hover:bg-[var(--color-surface-1)]/55",
        isOver &&
          "bg-[var(--color-accent-soft)] ring-1 ring-inset ring-[var(--color-accent)]"
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <span
          className={cn(
            "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums",
            today
              ? "bg-[var(--color-accent)] text-[var(--color-accent-foreground)]"
              : isOutsideMonth
                ? "text-[var(--color-subtle-foreground)]"
                : "text-[var(--color-secondary-foreground)]"
          )}
        >
          {format(day, "d")}
        </span>

        {canEdit && (
          <button
            type="button"
            aria-label={`Создать задачу на ${format(day, "d MMMM", { locale: ru })}`}
            onClick={(e) => {
              e.stopPropagation();
              onCreateForDay(dayKey);
            }}
            className="inline-flex h-5 w-5 items-center justify-center rounded-md text-[var(--color-muted-foreground)] opacity-0 transition-opacity hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5">
        {visibleItems.map((item) => (
          <DraggableCalendarTask
            key={item.task.id}
            item={item}
            projectKey={projectKey}
            compact={mode === "month"}
            canDrag={canEdit}
            onOpen={onOpenTask}
          />
        ))}

        {hiddenItems.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                onClick={(e) => e.stopPropagation()}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)] px-2 py-1 text-left text-[11px] font-medium text-[var(--color-accent)] transition-colors hover:border-[var(--color-border-strong)] tabular-nums cursor-pointer"
              >
                +{hiddenItems.length} ещё
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="w-64"
              onClick={(e) => e.stopPropagation()}
            >
              <DropdownMenuLabel className="tabular-nums">
                {format(day, "d MMMM yyyy", { locale: ru })}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {items.map((item) => (
                <DropdownMenuItem
                  key={item.task.id}
                  onClick={() => onOpenTask(item.task)}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="truncate text-xs">{item.task.title}</span>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--color-subtle-foreground)] tabular-nums">
                    {projectKey}-{item.task.number}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}

export function CalendarView({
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
          payload.error?.message ?? "Не удалось загрузить календарь"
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
  const [mode, setMode] = useState<CalendarMode>("month");
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [showUnscheduled, setShowUnscheduled] = useState(true);
  const [createDueDate, setCreateDueDate] = useState<string | null>(null);
  const [activeDragItem, setActiveDragItem] = useState<CalendarTaskItem | null>(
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

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const filteredGroups = useMemo(
    () =>
      filterBoardColumns(
        columns,
        filters,
        snapshot.project.key,
        snapshot.currentUserId
      ),
    [columns, filters, snapshot.project.key, snapshot.currentUserId]
  );

  const totalAll = useMemo(
    () => columns.reduce((acc, col) => acc + col.tasks.length, 0),
    [columns]
  );
  const totalVisible = useMemo(
    () =>
      filteredGroups.reduce((acc, item) => acc + item.visibleTasks.length, 0),
    [filteredGroups]
  );

  const { tasksByDay, unscheduledTasks } = useMemo(() => {
    const map = new Map<string, CalendarTaskItem[]>();
    const noDate: CalendarTaskItem[] = [];

    for (const group of filteredGroups) {
      for (const task of group.visibleTasks) {
        const entry: CalendarTaskItem = {
          task,
          columnColor: group.column.color,
          columnName: group.column.name,
          columnIsDone: group.column.isDone,
        };

        if (!task.dueDate) {
          noDate.push(entry);
          continue;
        }

        const parsed = new Date(task.dueDate);
        if (Number.isNaN(parsed.getTime())) {
          noDate.push(entry);
          continue;
        }

        const dayKey = format(parsed, "yyyy-MM-dd");
        const bucket = map.get(dayKey) ?? [];
        bucket.push(entry);
        map.set(dayKey, bucket);
      }
    }

    return { tasksByDay: map, unscheduledTasks: noDate };
  }, [filteredGroups]);

  const calendarDays = useMemo(() => {
    if (mode === "month") {
      const monthStart = startOfMonth(cursorDate);
      const monthEnd = endOfMonth(cursorDate);
      const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
      const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
      return eachDayOfInterval({ start: gridStart, end: gridEnd });
    }

    const weekStart = startOfWeek(cursorDate, { weekStartsOn: 1 });
    return eachDayOfInterval({
      start: weekStart,
      end: addDays(weekStart, 6),
    });
  }, [cursorDate, mode]);

  const periodLabel = useMemo(() => {
    if (mode === "month") {
      return capitalizeFirst(
        format(cursorDate, "LLLL yyyy", { locale: ru })
      );
    }
    const start = startOfWeek(cursorDate, { weekStartsOn: 1 });
    const end = addDays(start, 6);
    return `${format(start, "d MMM", { locale: ru })} — ${format(
      end,
      "d MMM yyyy",
      { locale: ru }
    )}`;
  }, [cursorDate, mode]);

  function commitColumns(nextColumns: BoardColumnDto[]) {
    setColumns(nextColumns);
    queryClient.setQueryData<ProjectBoardSnapshot>(
      ["project-board", snapshot.project.id],
      (prev) => (prev ? { ...prev, columns: nextColumns } : prev)
    );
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

  function handleDragStart(event: DragStartEvent) {
    const data = event.active.data.current as
      | { item?: CalendarTaskItem }
      | undefined;
    if (data?.item) {
      setActiveDragItem(data.item);
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    const dragged = activeDragItem;
    setActiveDragItem(null);

    if (!canEdit || !dragged || !event.over) {
      return;
    }

    const overId = String(event.over.id);
    if (!overId.startsWith("day:")) {
      return;
    }

    const targetDayKey = overId.slice(4);
    const currentDayKey = dragged.task.dueDate
      ? format(new Date(dragged.task.dueDate), "yyyy-MM-dd")
      : null;

    if (currentDayKey === targetDayKey) {
      return;
    }

    const nextDueIso = buildTargetDueDateIso(
      targetDayKey,
      dragged.task.dueDate
    );

    const previous = columns.map((c) => ({
      ...c,
      tasks: c.tasks.map((t) => ({ ...t })),
    }));

    const optimistic = previous.map((col) => ({
      ...col,
      tasks: col.tasks.map((t) =>
        t.id === dragged.task.id ? { ...t, dueDate: nextDueIso } : t
      ),
    }));
    commitColumns(optimistic);

    try {
      const response = await fetch(`/api/tasks/${dragged.task.id}`, {
        method: "PATCH",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ dueDate: nextDueIso }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: { message?: string };
      };

      if (!response.ok) {
        commitColumns(previous);
        toast.error(payload.error?.message ?? "Не удалось перенести дедлайн");
        return;
      }

      toast.success(
        `Дедлайн ${snapshot.project.key}-${dragged.task.number} перенесён на ${format(
          new Date(`${targetDayKey}T12:00:00`),
          "d MMMM",
          { locale: ru }
        )}`
      );
    } catch {
      commitColumns(previous);
      toast.error("Сетевая ошибка при переносе дедлайна");
    }
  }

  const isFilteredEmpty =
    hasActiveBoardFilters(filters) && totalAll > 0 && totalVisible === 0;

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

      {isFilteredEmpty ? (
        <EmptyState
          icon={SearchX}
          title="По выбранным фильтрам задач не найдено"
          description="Измените параметры поиска или сбросьте активные фильтры, чтобы отобразить задачи в календаре дедлайнов."
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={resetFilters}
            >
              Сбросить фильтры
            </Button>
          }
        />
      ) : (
        <>
          {/* Панель управления календарём */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-4 py-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Предыдущий период"
            onClick={() =>
              setCursorDate((prev) =>
                mode === "month" ? subMonths(prev, 1) : subWeeks(prev, 1)
              )
            }
            className="h-8.5 w-8.5"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCursorDate(new Date())}
            className="h-8.5 px-3 text-xs"
          >
            Сегодня
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Следующий период"
            onClick={() =>
              setCursorDate((prev) =>
                mode === "month" ? addMonths(prev, 1) : addWeeks(prev, 1)
              )
            }
            className="h-8.5 w-8.5"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>

          <h2 className="ml-2 text-base font-semibold text-[var(--color-foreground)] tabular-nums">
            {periodLabel}
          </h2>
        </div>

        <div className="inline-flex rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] p-1">
          <AnimatedBackground
            defaultValue={mode}
            onValueChange={(value) => {
              if (value === "month" || value === "week") {
                setMode(value);
              }
            }}
            className="rounded-lg border border-[var(--color-accent-border)] bg-[var(--color-surface-2)]"
          >
            <button
              type="button"
              data-id="month"
              className="px-3 py-1 text-xs font-medium text-[var(--color-muted-foreground)] data-[checked=true]:text-[var(--color-foreground)] cursor-pointer"
            >
              Месяц
            </button>
            <button
              type="button"
              data-id="week"
              className="px-3 py-1 text-xs font-medium text-[var(--color-muted-foreground)] data-[checked=true]:text-[var(--color-foreground)] cursor-pointer"
            >
              Неделя
            </button>
          </AnimatedBackground>
        </div>
      </div>

      <DndContext
        id={`calendar-dnd-${snapshot.project.id}`}
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={(e) => void handleDragEnd(e)}
        onDragCancel={() => setActiveDragItem(null)}
      >
        <section className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)]">
          <div className="overflow-x-auto">
            <div className="min-w-[780px]">
              {/* Заголовки дней недели (Пн – Вс) */}
              <div className="grid grid-cols-7 border-b border-[var(--color-border)] bg-[var(--color-column)]">
                {WEEKDAY_NAMES.map((dayName) => (
                  <div
                    key={dayName}
                    className="border-r border-[var(--color-border)] px-3 py-2 text-xs font-semibold text-[var(--color-muted-foreground)] last:border-r-0"
                  >
                    {dayName}
                  </div>
                ))}
              </div>

              {/* Сетка дат */}
              <div className="grid grid-cols-7 [&>*:nth-child(7n)]:border-r-0">
                {calendarDays.map((day) => {
                  const dayKey = format(day, "yyyy-MM-dd");
                  const items = tasksByDay.get(dayKey) ?? [];
                  const isOutsideMonth =
                    mode === "month" && !isSameMonth(day, cursorDate);

                  return (
                    <DroppableDayCell
                      key={dayKey}
                      day={day}
                      dayKey={dayKey}
                      mode={mode}
                      isOutsideMonth={isOutsideMonth}
                      items={items}
                      projectKey={snapshot.project.key}
                      canEdit={canEdit}
                      onCreateForDay={(key) => setCreateDueDate(key)}
                      onOpenTask={openTaskDrawer}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Блок задач без дедлайна */}
        {unscheduledTasks.length > 0 && (
          <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)]">
            <button
              type="button"
              onClick={() => setShowUnscheduled((prev) => !prev)}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-[var(--color-foreground)] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <CalendarIcon className="h-4 w-4 text-[var(--color-accent)]" />
                Задачи без дедлайна
                <span className="rounded-full bg-[var(--color-surface-2)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-secondary-foreground)] tabular-nums">
                  {unscheduledTasks.length}
                </span>
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 text-[var(--color-muted-foreground)] transition-transform",
                  showUnscheduled && "rotate-180"
                )}
              />
            </button>

            {showUnscheduled && (
              <div className="border-t border-[var(--color-border)] px-4 py-3">
                {canEdit && (
                  <p className="mb-2.5 text-[11px] text-[var(--color-muted-foreground)]">
                    Перетащите любую задачу на дату в календаре, чтобы задать срок
                  </p>
                )}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {unscheduledTasks.map((item) => (
                    <DraggableCalendarTask
                      key={item.task.id}
                      item={item}
                      projectKey={snapshot.project.key}
                      compact
                      canDrag={canEdit}
                      onOpen={openTaskDrawer}
                    />
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        <DragOverlay>
          {activeDragItem ? (
            <div className="w-44">
              <CalendarTaskPillView
                item={activeDragItem}
                projectKey={snapshot.project.key}
                compact
                isOverlay
              />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
        </>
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
          defaultDueDate={createDueDate}
          open={Boolean(createDueDate)}
          onOpenChange={(open) => {
            if (!open) setCreateDueDate(null);
          }}
        />
      )}
    </ViewTransition>
  );
}
