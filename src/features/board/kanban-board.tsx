"use client";

import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  horizontalListSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import type { TaskPriority } from "@prisma/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, SearchX } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ViewTransition } from "@/components/ui/view-transition";
import { BoardColumn } from "@/features/board/board-column";
import {
  BoardFilters,
  hasActiveBoardFilters,
} from "@/features/board/board-filters";
import {
  ColumnFormDialog,
  DeleteColumnDialog,
} from "@/features/board/column-dialog";
import { TaskCardView } from "@/features/board/task-card";
import { TaskDetailDrawer } from "@/features/task-detail/task-detail-drawer";
import { useBoardFilters } from "@/hooks/use-board-filters";
import { filterBoardColumns } from "@/lib/board/filters";
import { createMutationHeaders } from "@/lib/realtime-client";
import type {
  BoardColumnDto,
  BoardTagDto,
  BoardTaskCardDto,
  ProjectBoardSnapshot,
} from "@/types/board";

type ActiveDragItem =
  | { type: "column"; column: BoardColumnDto }
  | { type: "task"; task: BoardTaskCardDto; columnIsDone: boolean };

function cloneColumns(columns: ReadonlyArray<BoardColumnDto>): BoardColumnDto[] {
  return columns.map((col) => ({
    ...col,
    tasks: col.tasks.map((task) => ({ ...task })),
  }));
}

function findColumnIdByTaskOrColumnId(
  columns: ReadonlyArray<BoardColumnDto>,
  id: string
): string | null {
  if (columns.some((col) => col.id === id)) {
    return id;
  }
  for (const col of columns) {
    if (col.tasks.some((task) => task.id === id)) {
      return col.id;
    }
  }
  return null;
}

export function KanbanBoard({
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
        throw new Error(payload.error?.message ?? "Не удалось загрузить доску");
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

  const urlTaskParam = searchParams.get("task");
  const { filters, setFilters, resetFilters } = useBoardFilters();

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

  const [activeDrag, setActiveDrag] = useState<ActiveDragItem | null>(null);
  const dragSnapshotRef = useRef<BoardColumnDto[] | null>(null);
  const dragOriginRef = useRef<{ columnId: string; index: number } | null>(null);

  const [createColOpen, setCreateColOpen] = useState(false);
  const [editingCol, setEditingCol] = useState<BoardColumnDto | null>(null);
  const [deletingCol, setDeletingCol] = useState<BoardColumnDto | null>(null);

  const isViewer = snapshot.currentRole === "VIEWER";
  const canManageColumns =
    snapshot.currentRole === "ADMIN" || snapshot.currentRole === "MANAGER";
  const canEditTasks = !isViewer;
  const isFiltered = hasActiveBoardFilters(filters);
  const canDragTasks = canEditTasks && !isFiltered;
  const canDragColumns = canManageColumns && !isFiltered;

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const columnIds = useMemo(() => columns.map((c) => c.id), [columns]);

  const collisionDetection: CollisionDetection = useCallback(
    (args) => {
      if (activeDrag?.type === "column") {
        return closestCorners({
          ...args,
          droppableContainers: args.droppableContainers.filter((container) =>
            columnIds.includes(String(container.id))
          ),
        });
      }

      const pointerHits = pointerWithin(args);
      if (pointerHits.length > 0) {
        return pointerHits;
      }

      const rectHits = rectIntersection(args);
      if (rectHits.length > 0) {
        return rectHits;
      }

      return closestCorners(args);
    },
    [activeDrag, columnIds]
  );

  function commitColumnsToCache(nextColumns: BoardColumnDto[]) {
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

  const filteredColumns = useMemo(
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
    () => filteredColumns.reduce((acc, item) => acc + item.visibleTasks.length, 0),
    [filteredColumns]
  );

  function handleDragStart(event: DragStartEvent) {
    const data = event.active.data.current as
      | { type?: string; columnId?: string; task?: BoardTaskCardDto }
      | undefined;

    dragSnapshotRef.current = cloneColumns(columns);

    if (data?.type === "column") {
      const col = columns.find((c) => c.id === String(event.active.id));
      if (col) {
        setActiveDrag({ type: "column", column: col });
      }
      return;
    }

    const activeId = String(event.active.id);
    for (const col of columns) {
      const idx = col.tasks.findIndex((t) => t.id === activeId);
      if (idx !== -1) {
        dragOriginRef.current = { columnId: col.id, index: idx };
        setActiveDrag({
          type: "task",
          task: col.tasks[idx]!,
          columnIsDone: col.isDone,
        });
        break;
      }
    }
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over || activeDrag?.type !== "task") {
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) {
      return;
    }

    setColumns((prev) => {
      const sourceColId = findColumnIdByTaskOrColumnId(prev, activeId);
      const targetColId = findColumnIdByTaskOrColumnId(prev, overId);

      if (!sourceColId || !targetColId || sourceColId === targetColId) {
        return prev;
      }

      const sourceColIndex = prev.findIndex((c) => c.id === sourceColId);
      const targetColIndex = prev.findIndex((c) => c.id === targetColId);
      if (sourceColIndex === -1 || targetColIndex === -1) {
        return prev;
      }

      const sourceCol = prev[sourceColIndex]!;
      const targetCol = prev[targetColIndex]!;
      const activeIndex = sourceCol.tasks.findIndex((t) => t.id === activeId);
      if (activeIndex === -1) {
        return prev;
      }

      const overTaskIndex = targetCol.tasks.findIndex((t) => t.id === overId);
      const insertIndex =
        overTaskIndex >= 0 ? overTaskIndex : targetCol.tasks.length;

      const movingTask: BoardTaskCardDto = {
        ...sourceCol.tasks[activeIndex]!,
        columnId: targetCol.id,
      };

      const next = cloneColumns(prev);
      next[sourceColIndex]!.tasks.splice(activeIndex, 1);
      next[targetColIndex]!.tasks.splice(insertIndex, 0, movingTask);
      return next;
    });
  }

  async function handleDragEnd(event: DragEndEvent) {
    const currentDrag = activeDrag;
    const savedSnapshot = dragSnapshotRef.current;
    const origin = dragOriginRef.current;

    setActiveDrag(null);
    dragSnapshotRef.current = null;
    dragOriginRef.current = null;

    const { active, over } = event;
    if (!over || !currentDrag) {
      if (savedSnapshot) setColumns(savedSnapshot);
      return;
    }

    if (currentDrag.type === "column") {
      const activeId = String(active.id);
      const overId = String(over.id);
      if (activeId === overId) {
        return;
      }

      const oldIndex = columns.findIndex((c) => c.id === activeId);
      const newIndex = columns.findIndex((c) => c.id === overId);
      if (oldIndex < 0 || newIndex < 0) {
        return;
      }

      const reordered = arrayMove(columns, oldIndex, newIndex).map(
        (col, idx) => ({ ...col, position: idx })
      );
      commitColumnsToCache(reordered);

      try {
        const response = await fetch("/api/columns/reorder", {
          method: "PATCH",
          headers: createMutationHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({
            projectId: snapshot.project.id,
            orderedColumnIds: reordered.map((c) => c.id),
          }),
        });

        if (!response.ok) {
          const payload = (await response.json().catch(() => ({}))) as {
            error?: { message?: string };
          };
          if (savedSnapshot) commitColumnsToCache(savedSnapshot);
          toast.error(
            payload.error?.message ?? "Не удалось сохранить порядок колонок"
          );
          return;
        }
        router.refresh();
      } catch {
        if (savedSnapshot) commitColumnsToCache(savedSnapshot);
        toast.error("Сетевая ошибка при сохранении порядка колонок");
      }
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);

    let nextColumns = cloneColumns(columns);
    const currentColId = findColumnIdByTaskOrColumnId(nextColumns, activeId);
    const overColId = findColumnIdByTaskOrColumnId(nextColumns, overId);

    if (!currentColId || !overColId) {
      if (savedSnapshot) setColumns(savedSnapshot);
      return;
    }

    const currentColIdx = nextColumns.findIndex((c) => c.id === currentColId);
    const targetColIdx = nextColumns.findIndex((c) => c.id === overColId);

    if (currentColIdx === targetColIdx) {
      const col = nextColumns[currentColIdx]!;
      const oldIdx = col.tasks.findIndex((t) => t.id === activeId);
      const overIdx = col.tasks.findIndex((t) => t.id === overId);
      const newIdx = overIdx >= 0 ? overIdx : col.tasks.length - 1;
      if (oldIdx >= 0 && newIdx >= 0 && oldIdx !== newIdx) {
        col.tasks = arrayMove(col.tasks, oldIdx, newIdx);
      }
    }

    const finalCol = nextColumns.find((c) =>
      c.tasks.some((t) => t.id === activeId)
    );
    if (!finalCol) {
      if (savedSnapshot) setColumns(savedSnapshot);
      return;
    }

    const finalIndex = finalCol.tasks.findIndex((t) => t.id === activeId);
    if (
      origin &&
      origin.columnId === finalCol.id &&
      origin.index === finalIndex
    ) {
      return;
    }

    const originCol = savedSnapshot?.find((c) => c.id === origin?.columnId);
    nextColumns = nextColumns.map((col) => ({
      ...col,
      tasks: col.tasks.map((task, idx) => {
        if (task.id !== activeId) {
          return { ...task, position: idx };
        }
        let nextCompletedAt = task.completedAt;
        if (originCol && originCol.id !== col.id) {
          if (col.isDone && !originCol.isDone) {
            nextCompletedAt = new Date().toISOString();
          } else if (!col.isDone && originCol.isDone) {
            nextCompletedAt = null;
          }
        }
        return {
          ...task,
          columnId: col.id,
          position: idx,
          completedAt: nextCompletedAt,
        };
      }),
    }));

    commitColumnsToCache(nextColumns);

    try {
      const response = await fetch("/api/tasks/reorder", {
        method: "PATCH",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          taskId: activeId,
          targetColumnId: finalCol.id,
          targetIndex: finalIndex,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: { completedAt: string | null };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        if (savedSnapshot) commitColumnsToCache(savedSnapshot);
        toast.error(
          payload.error?.message ?? "Не удалось переместить задачу"
        );
        return;
      }

      if (activeTaskId === activeId) {
        void queryClient.invalidateQueries({ queryKey: ["task-detail", activeId] });
      }
      router.refresh();
    } catch {
      if (savedSnapshot) commitColumnsToCache(savedSnapshot);
      toast.error("Сетевая ошибка при переносе задачи");
    }
  }

  async function handleQuickCreateTask(payload: {
    columnId: string;
    title: string;
    priority: TaskPriority;
  }): Promise<boolean> {
    if (!canEditTasks) return false;

    const tempId = `temp-${Date.now()}`;
    const targetCol = columns.find((c) => c.id === payload.columnId);
    if (!targetCol) return false;

    const optimisticCard: BoardTaskCardDto = {
      id: tempId,
      projectId: snapshot.project.id,
      columnId: payload.columnId,
      number: 0,
      title: payload.title,
      description: null,
      priority: payload.priority,
      position: targetCol.tasks.length,
      dueDate: null,
      completedAt: targetCol.isDone ? new Date().toISOString() : null,
      coverUrl: null,
      creatorId: snapshot.currentUserId,
      assignees: [],
      tags: [],
      subtaskTotal: 0,
      subtaskCompleted: 0,
      commentCount: 0,
      attachmentCount: 0,
    };

    const previous = cloneColumns(columns);
    const withTemp = columns.map((col) =>
      col.id === payload.columnId
        ? { ...col, tasks: [...col.tasks, optimisticCard] }
        : col
    );
    commitColumnsToCache(withTemp);

    try {
      const response = await fetch(`/api/projects/${snapshot.project.id}/tasks`, {
        method: "POST",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      });

      const body = (await response.json().catch(() => ({}))) as {
        data?: BoardTaskCardDto;
        error?: { message?: string };
      };

      if (!response.ok || !body.data) {
        commitColumnsToCache(previous);
        toast.error(body.error?.message ?? "Не удалось создать задачу");
        return false;
      }

      const created = body.data;
      const replaced = withTemp.map((col) =>
        col.id === payload.columnId
          ? {
              ...col,
              tasks: col.tasks.map((t) => (t.id === tempId ? created : t)),
            }
          : col
      );
      commitColumnsToCache(replaced);
      toast.success(
        `Задача ${snapshot.project.key}-${created.number} создана`
      );
      router.refresh();
      return true;
    } catch {
      commitColumnsToCache(previous);
      toast.error("Сетевая ошибка при создании задачи");
      return false;
    }
  }

  async function handleCreateColumn(payload: {
    name: string;
    color: string;
    isDone: boolean;
    wipLimit: number | null;
  }): Promise<boolean> {
    try {
      const response = await fetch(
        `/api/projects/${snapshot.project.id}/columns`,
        {
          method: "POST",
          headers: createMutationHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify(payload),
        }
      );

      const body = (await response.json().catch(() => ({}))) as {
        data?: BoardColumnDto;
        error?: { message?: string };
      };

      if (!response.ok || !body.data) {
        toast.error(body.error?.message ?? "Не удалось создать колонку");
        return false;
      }

      commitColumnsToCache([...columns, body.data]);
      toast.success(`Колонка «${body.data.name}» добавлена`);
      router.refresh();
      return true;
    } catch {
      toast.error("Сетевая ошибка при создании колонки");
      return false;
    }
  }

  async function handleUpdateColumn(payload: {
    name: string;
    color: string;
    isDone: boolean;
    wipLimit: number | null;
  }): Promise<boolean> {
    if (!editingCol) return false;
    const targetId = editingCol.id;
    const prev = cloneColumns(columns);

    const optimistic = columns.map((col) =>
      col.id === targetId ? { ...col, ...payload } : col
    );
    commitColumnsToCache(optimistic);

    try {
      const response = await fetch(`/api/columns/${targetId}`, {
        method: "PATCH",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      });

      const body = (await response.json().catch(() => ({}))) as {
        error?: { message?: string };
      };

      if (!response.ok) {
        commitColumnsToCache(prev);
        toast.error(body.error?.message ?? "Не удалось обновить колонку");
        return false;
      }

      toast.success(`Колонка «${payload.name}» обновлена`);
      void queryClient.invalidateQueries({
        queryKey: ["project-board", snapshot.project.id],
      });
      router.refresh();
      return true;
    } catch {
      commitColumnsToCache(prev);
      toast.error("Сетевая ошибка при сохранении колонки");
      return false;
    }
  }

  async function handleDeleteColumn(
    columnId: string,
    moveTasksToColumnId: string | null
  ): Promise<boolean> {
    try {
      const response = await fetch(`/api/columns/${columnId}`, {
        method: "DELETE",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ moveTasksToColumnId }),
      });

      const body = (await response.json().catch(() => ({}))) as {
        error?: { message?: string };
      };

      if (!response.ok) {
        toast.error(body.error?.message ?? "Не удалось удалить колонку");
        return false;
      }

      toast.success("Колонка удалена");
      await queryClient.invalidateQueries({
        queryKey: ["project-board", snapshot.project.id],
      });
      router.refresh();
      return true;
    } catch {
      toast.error("Сетевая ошибка при удалении колонки");
      return false;
    }
  }

  function handleBoardSyncFromDrawer(updatedCard: BoardTaskCardDto) {
    const next = cloneColumns(columns).map((col) => ({
      ...col,
      tasks: col.tasks.filter((t) => t.id !== updatedCard.id),
    }));

    const targetCol = next.find((c) => c.id === updatedCard.columnId);
    if (targetCol) {
      targetCol.tasks.push(updatedCard);
      targetCol.tasks.sort((a, b) => a.position - b.position);
    }

    commitColumnsToCache(next);
  }

  function handleTaskDeletedFromDrawer(deletedId: string, columnId: string) {
    const next = columns.map((col) =>
      col.id === columnId
        ? { ...col, tasks: col.tasks.filter((t) => t.id !== deletedId) }
        : col
    );
    commitColumnsToCache(next);
    router.refresh();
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
          description="Измените параметры поиска или сбросьте активные фильтры, чтобы снова увидеть карточки на доске."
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
        <DndContext
        id={`kanban-dnd-${snapshot.project.id}`}
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={(e) => void handleDragEnd(e)}
        onDragCancel={() => {
          if (dragSnapshotRef.current) {
            setColumns(dragSnapshotRef.current);
          }
          setActiveDrag(null);
          dragSnapshotRef.current = null;
          dragOriginRef.current = null;
        }}
      >
        <div className="flex items-start gap-4 overflow-x-auto pb-4">
          <SortableContext
            items={columnIds}
            strategy={horizontalListSortingStrategy}
          >
            {filteredColumns.map(({ column, visibleTasks }) => (
              <BoardColumn
                key={column.id}
                column={column}
                visibleTasks={visibleTasks}
                projectKey={snapshot.project.key}
                canManageColumns={canManageColumns}
                canCreateTask={canEditTasks}
                canDragTasks={canDragTasks}
                canDragColumn={canDragColumns}
                canDeleteColumn={columns.length > 1}
                onOpenTask={openTaskDrawer}
                onQuickCreateTask={handleQuickCreateTask}
                onEditColumn={(col) => setEditingCol(col)}
                onDeleteColumn={(col) => setDeletingCol(col)}
              />
            ))}
          </SortableContext>

          {canManageColumns && (
            <button
              type="button"
              onClick={() => setCreateColOpen(true)}
              className="tactile-press flex h-[52px] w-[260px] shrink-0 items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-column)]/45 px-4 text-xs font-semibold text-[var(--color-muted-foreground)] transition-colors hover:border-[var(--color-accent-border)] hover:bg-[var(--color-column)] hover:text-[var(--color-foreground)] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Добавить колонку
            </button>
          )}
        </div>

        <DragOverlay>
          {activeDrag?.type === "task" ? (
            <div className="w-[288px]">
              <TaskCardView
                task={activeDrag.task}
                projectKey={snapshot.project.key}
                columnIsDone={activeDrag.columnIsDone}
                isOverlay
              />
            </div>
          ) : activeDrag?.type === "column" ? (
            <div className="w-[312px] rounded-xl border border-[var(--color-accent-border)] bg-[var(--color-column)] p-3 opacity-90 shadow-[var(--shadow-drag)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: activeDrag.column.color }}
                  />
                  <span className="text-sm font-semibold text-[var(--color-foreground)]">
                    {activeDrag.column.name}
                  </span>
                </div>
                <span className="rounded-full bg-[var(--color-surface-2)] px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                  {activeDrag.column.tasks.length}
                </span>
              </div>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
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
        onBoardSync={handleBoardSyncFromDrawer}
        onTaskDeleted={handleTaskDeletedFromDrawer}
        onTagCreated={(tag) => setTags((prev) => [...prev, tag])}
      />

      <ColumnFormDialog
        open={createColOpen}
        onOpenChange={setCreateColOpen}
        onSubmit={handleCreateColumn}
      />

      <ColumnFormDialog
        open={Boolean(editingCol)}
        onOpenChange={(open) => {
          if (!open) setEditingCol(null);
        }}
        initialColumn={editingCol}
        onSubmit={handleUpdateColumn}
      />

      <DeleteColumnDialog
        column={deletingCol}
        otherColumns={columns.filter((c) => c.id !== deletingCol?.id)}
        open={Boolean(deletingCol)}
        onOpenChange={(open) => {
          if (!open) setDeletingCol(null);
        }}
        onConfirm={handleDeleteColumn}
      />
    </ViewTransition>
  );
}
