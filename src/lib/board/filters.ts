import type { TaskPriority } from "@prisma/client";
import { isPast, isToday } from "date-fns";
import type { BoardColumnDto, BoardTaskCardDto } from "@/types/board";

export interface BoardFilterState {
  search: string;
  assigneeId: string;
  priority: TaskPriority | "ALL";
  tagId: string;
  onlyOverdue: boolean;
  onlyMine: boolean;
}

export const DEFAULT_BOARD_FILTERS: BoardFilterState = {
  search: "",
  assigneeId: "ALL",
  priority: "ALL",
  tagId: "ALL",
  onlyOverdue: false,
  onlyMine: false,
};

const FILTER_PARAM_KEYS = [
  "q",
  "assignee",
  "priority",
  "tag",
  "overdue",
  "mine",
] as const;

const VALID_PRIORITIES = new Set<TaskPriority>([
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
]);

export interface SearchParamsLike {
  get(name: string): string | null;
  toString(): string;
}

export function parseBoardFiltersFromSearchParams(
  params: SearchParamsLike
): BoardFilterState {
  const search = params.get("q") ?? "";
  const assigneeId = params.get("assignee")?.trim() || "ALL";
  const rawPriority = params.get("priority")?.toUpperCase() ?? "ALL";
  const priority = VALID_PRIORITIES.has(rawPriority as TaskPriority)
    ? (rawPriority as TaskPriority)
    : "ALL";
  const tagId = params.get("tag")?.trim() || "ALL";
  const onlyOverdue = params.get("overdue") === "1";
  const onlyMine = params.get("mine") === "1";

  return {
    search,
    assigneeId,
    priority,
    tagId,
    onlyOverdue,
    onlyMine,
  };
}

export function applyBoardFiltersToSearchParams(
  currentParams: SearchParamsLike,
  nextFilters: BoardFilterState
): URLSearchParams {
  const params = new URLSearchParams(currentParams.toString());

  const trimmedSearch = nextFilters.search.trim();
  if (trimmedSearch) {
    params.set("q", trimmedSearch);
  } else {
    params.delete("q");
  }

  if (nextFilters.assigneeId !== "ALL") {
    params.set("assignee", nextFilters.assigneeId);
  } else {
    params.delete("assignee");
  }

  if (nextFilters.priority !== "ALL") {
    params.set("priority", nextFilters.priority);
  } else {
    params.delete("priority");
  }

  if (nextFilters.tagId !== "ALL") {
    params.set("tag", nextFilters.tagId);
  } else {
    params.delete("tag");
  }

  if (nextFilters.onlyOverdue) {
    params.set("overdue", "1");
  } else {
    params.delete("overdue");
  }

  if (nextFilters.onlyMine) {
    params.set("mine", "1");
  } else {
    params.delete("mine");
  }

  return params;
}

export function extractFilterQueryString(params: SearchParamsLike): string {
  const next = new URLSearchParams();
  for (const key of FILTER_PARAM_KEYS) {
    const val = params.get(key);
    if (val) {
      next.set(key, val);
    }
  }
  return next.toString();
}

export function hasActiveBoardFilters(filters: BoardFilterState): boolean {
  return (
    filters.search.trim().length > 0 ||
    filters.assigneeId !== "ALL" ||
    filters.priority !== "ALL" ||
    filters.tagId !== "ALL" ||
    filters.onlyOverdue ||
    filters.onlyMine
  );
}

export function countActiveBoardFilters(filters: BoardFilterState): number {
  let count = 0;
  if (filters.search.trim().length > 0) count += 1;
  if (filters.assigneeId !== "ALL") count += 1;
  if (filters.priority !== "ALL") count += 1;
  if (filters.tagId !== "ALL") count += 1;
  if (filters.onlyOverdue) count += 1;
  if (filters.onlyMine) count += 1;
  return count;
}

export function filterBoardColumns(
  columns: ReadonlyArray<BoardColumnDto>,
  filters: BoardFilterState,
  projectKey: string,
  currentUserId: string
): Array<{ column: BoardColumnDto; visibleTasks: BoardTaskCardDto[] }> {
  const q = filters.search.trim().toLowerCase();

  return columns.map((column) => {
    const visibleTasks = column.tasks.filter((task) => {
      if (q) {
        const key = `${projectKey}-${task.number}`.toLowerCase();
        const titleMatch = task.title.toLowerCase().includes(q);
        const descMatch = (task.description ?? "").toLowerCase().includes(q);
        const keyMatch = key.includes(q);
        if (!titleMatch && !descMatch && !keyMatch) {
          return false;
        }
      }

      if (filters.assigneeId === "UNASSIGNED") {
        if (task.assignees.length > 0) return false;
      } else if (filters.assigneeId !== "ALL") {
        if (!task.assignees.some((a) => a.id === filters.assigneeId)) {
          return false;
        }
      }

      if (filters.priority !== "ALL" && task.priority !== filters.priority) {
        return false;
      }

      if (
        filters.tagId !== "ALL" &&
        !task.tags.some((t) => t.id === filters.tagId)
      ) {
        return false;
      }

      if (filters.onlyOverdue) {
        const isCompleted = Boolean(task.completedAt) || column.isDone;
        const due = task.dueDate ? new Date(task.dueDate) : null;
        const overdue =
          !isCompleted && due !== null && isPast(due) && !isToday(due);
        if (!overdue) return false;
      }

      if (filters.onlyMine) {
        if (!task.assignees.some((a) => a.id === currentUserId)) {
          return false;
        }
      }

      return true;
    });

    return { column, visibleTasks };
  });
}
