import type { TaskPriority } from "@prisma/client";
import {
  eachDayOfInterval,
  endOfDay,
  format,
  isPast,
  isToday,
  startOfDay,
  subDays,
} from "date-fns";
import { ru } from "date-fns/locale";
import { prisma } from "@/lib/prisma";
import type {
  AnalyticsRange,
  AssigneeWorkloadPointDto,
  BurndownPointDto,
  PriorityDistributionPointDto,
  PriorityKey,
  ProjectAnalyticsDto,
  StatusDistributionPointDto,
} from "@/types/analytics";

const PRIORITY_META: ReadonlyArray<{
  priority: PriorityKey;
  label: string;
  color: string;
}> = [
  { priority: "CRITICAL", label: "Критический", color: "#F87171" },
  { priority: "HIGH", label: "Высокий", color: "#FB923C" },
  { priority: "MEDIUM", label: "Средний", color: "#F59E0B" },
  { priority: "LOW", label: "Низкий", color: "#34D399" },
];

export function parseAnalyticsRange(raw: string | null): AnalyticsRange {
  if (raw === "7d" || raw === "14d" || raw === "30d") {
    return raw;
  }
  return "14d";
}

function getRangeDays(range: AnalyticsRange): number {
  switch (range) {
    case "7d":
      return 7;
    case "30d":
      return 30;
    case "14d":
    default:
      return 14;
  }
}

export async function getProjectAnalytics(
  projectId: string,
  range: AnalyticsRange = "14d"
): Promise<ProjectAnalyticsDto> {
  const now = new Date();
  const daysCount = getRangeDays(range);
  const windowStart = startOfDay(subDays(now, daysCount - 1));
  const todayEnd = endOfDay(now);

  const [columns, tasks] = await Promise.all([
    prisma.boardColumn.findMany({
      where: { projectId },
      orderBy: { position: "asc" },
      select: {
        id: true,
        name: true,
        color: true,
        isDone: true,
        position: true,
      },
    }),
    prisma.task.findMany({
      where: { projectId },
      select: {
        id: true,
        columnId: true,
        priority: true,
        dueDate: true,
        completedAt: true,
        createdAt: true,
        column: {
          select: {
            isDone: true,
          },
        },
        assignees: {
          select: {
            user: {
              select: {
                id: true,
                name: true,
                image: true,
              },
            },
          },
        },
      },
    }),
  ]);

  const totalTasks = tasks.length;

  let completedTasks = 0;
  let overdueTasks = 0;
  let dueSoonTasks = 0;

  const last7Start = startOfDay(subDays(now, 6));
  const prev7Start = startOfDay(subDays(now, 13));
  const prev7End = endOfDay(subDays(now, 7));

  let velocityPerWeek = 0;
  let previousVelocityPerWeek = 0;

  const columnCounts = new Map<string, number>();
  for (const col of columns) {
    columnCounts.set(col.id, 0);
  }

  const priorityCounts = new Map<TaskPriority, number>([
    ["CRITICAL", 0],
    ["HIGH", 0],
    ["MEDIUM", 0],
    ["LOW", 0],
  ]);

  const workloadMap = new Map<string, AssigneeWorkloadPointDto>();

  const soonHorizonMs = now.getTime() + 24 * 60 * 60 * 1000;

  for (const task of tasks) {
    const isCompleted = Boolean(task.completedAt) || task.column.isDone;
    // Match exact overdue rule from src/lib/board/filters.ts
    const isOverdue =
      !isCompleted &&
      task.dueDate !== null &&
      isPast(task.dueDate) &&
      !isToday(task.dueDate);
    const isDueSoon =
      !isCompleted &&
      task.dueDate !== null &&
      !isOverdue &&
      task.dueDate.getTime() <= soonHorizonMs;

    if (isCompleted) {
      completedTasks += 1;
      if (task.completedAt) {
        if (task.completedAt >= last7Start && task.completedAt <= todayEnd) {
          velocityPerWeek += 1;
        } else if (
          task.completedAt >= prev7Start &&
          task.completedAt <= prev7End
        ) {
          previousVelocityPerWeek += 1;
        }
      }
    }

    if (isOverdue) {
      overdueTasks += 1;
    }

    if (isDueSoon) {
      dueSoonTasks += 1;
    }

    columnCounts.set(task.columnId, (columnCounts.get(task.columnId) ?? 0) + 1);
    priorityCounts.set(
      task.priority,
      (priorityCounts.get(task.priority) ?? 0) + 1
    );

    if (task.assignees.length === 0) {
      const existing = workloadMap.get("unassigned") ?? {
        userId: "unassigned",
        name: "Без исполнителя",
        avatarUrl: null,
        active: 0,
        completed: 0,
        overdue: 0,
        total: 0,
      };
      if (isCompleted) {
        existing.completed += 1;
      } else if (isOverdue) {
        existing.overdue += 1;
      } else {
        existing.active += 1;
      }
      existing.total += 1;
      workloadMap.set("unassigned", existing);
    } else {
      for (const assignee of task.assignees) {
        const user = assignee.user;
        const existing = workloadMap.get(user.id) ?? {
          userId: user.id,
          name: user.name,
          avatarUrl: user.image,
          active: 0,
          completed: 0,
          overdue: 0,
          total: 0,
        };
        if (isCompleted) {
          existing.completed += 1;
        } else if (isOverdue) {
          existing.overdue += 1;
        } else {
          existing.active += 1;
        }
        existing.total += 1;
        workloadMap.set(user.id, existing);
      }
    }
  }

  const inProgressTasks = Math.max(0, totalTasks - completedTasks);
  const completionRate =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const velocityDelta = velocityPerWeek - previousVelocityPerWeek;

  // Burndown series across daysCount days
  const intervalDays = eachDayOfInterval({
    start: windowStart,
    end: startOfDay(now),
  });

  const rawActualCounts = intervalDays.map((day) => {
    const dayStart = startOfDay(day);
    const dayEnd = endOfDay(day);
    let actualRemaining = 0;
    let completedOnDay = 0;

    for (const task of tasks) {
      const existedByDay = task.createdAt <= dayEnd;
      const completedByDay =
        (task.completedAt !== null && task.completedAt <= dayEnd) ||
        (task.completedAt === null && task.column.isDone);

      if (existedByDay && !completedByDay) {
        actualRemaining += 1;
      }

      if (
        task.completedAt !== null &&
        task.completedAt >= dayStart &&
        task.completedAt <= dayEnd
      ) {
        completedOnDay += 1;
      }
    }

    return {
      day,
      actualRemaining,
      completedOnDay,
    };
  });

  const firstActual = rawActualCounts[0]?.actualRemaining ?? 0;
  const initialScope =
    firstActual > 0 ? firstActual : totalTasks > 0 ? totalTasks : 0;

  const burndown: BurndownPointDto[] = rawActualCounts.map((item, idx) => {
    const denominator = Math.max(rawActualCounts.length - 1, 1);
    const ideal =
      initialScope > 0
        ? Number((initialScope * (1 - idx / denominator)).toFixed(1))
        : 0;

    return {
      date: format(item.day, "yyyy-MM-dd"),
      label: format(item.day, "d MMM", { locale: ru }),
      ideal,
      actual: item.actualRemaining,
      completedOnDay: item.completedOnDay,
    };
  });

  const byStatus: StatusDistributionPointDto[] = columns.map((col) => {
    const count = columnCounts.get(col.id) ?? 0;
    return {
      columnId: col.id,
      name: col.name,
      color: col.color,
      isDone: col.isDone,
      count,
      share: totalTasks > 0 ? Math.round((count / totalTasks) * 100) : 0,
    };
  });

  const byPriority: PriorityDistributionPointDto[] = PRIORITY_META.map(
    (meta) => {
      const count = priorityCounts.get(meta.priority) ?? 0;
      return {
        priority: meta.priority,
        label: meta.label,
        color: meta.color,
        count,
        share: totalTasks > 0 ? Math.round((count / totalTasks) * 100) : 0,
      };
    }
  );

  const byAssignee: AssigneeWorkloadPointDto[] = Array.from(
    workloadMap.values()
  ).sort((a, b) => {
    if (a.userId === "unassigned" && b.userId !== "unassigned") return 1;
    if (b.userId === "unassigned" && a.userId !== "unassigned") return -1;
    return b.total - a.total;
  });

  return {
    projectId,
    range,
    generatedAt: now.toISOString(),
    kpis: {
      totalTasks,
      completedTasks,
      completionRate,
      inProgressTasks,
      overdueTasks,
      dueSoonTasks,
      velocityPerWeek,
      previousVelocityPerWeek,
      velocityDelta,
    },
    burndown,
    byStatus,
    byPriority,
    byAssignee,
  };
}
