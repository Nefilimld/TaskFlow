import type { NotificationType } from "@prisma/client";
import { buildTaskLinkUrl } from "@/lib/notifications/service";
import { prisma } from "@/lib/prisma";
import { publishUserNotificationEvent } from "@/lib/realtime";

const SYNC_THROTTLE_MS = 5 * 60 * 1000;
const SOON_WINDOW_MS = 24 * 60 * 60 * 1000;

const globalForDeadlineSync = globalThis as unknown as {
  __taskflowDeadlineSyncAt?: Map<string, number>;
};

const lastSyncMap =
  globalForDeadlineSync.__taskflowDeadlineSyncAt ?? new Map<string, number>();

if (process.env.NODE_ENV !== "production") {
  globalForDeadlineSync.__taskflowDeadlineSyncAt = lastSyncMap;
}

function toDayStamp(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function syncDeadlineNotificationsForUser(
  userId: string,
  options?: { force?: boolean }
): Promise<number> {
  const nowMs = Date.now();
  const lastSync = lastSyncMap.get(userId) ?? 0;

  if (!options?.force && nowMs - lastSync < SYNC_THROTTLE_MS) {
    return 0;
  }

  lastSyncMap.set(userId, nowMs);

  const now = new Date(nowMs);
  const soonThreshold = new Date(nowMs + SOON_WINDOW_MS);
  const dayStamp = toDayStamp(now);

  const dueTasks = await prisma.task.findMany({
    where: {
      completedAt: null,
      column: { isDone: false },
      dueDate: { not: null, lte: soonThreshold },
      assignees: {
        some: { userId },
      },
    },
    select: {
      id: true,
      number: true,
      title: true,
      dueDate: true,
      project: {
        select: {
          key: true,
          workspace: {
            select: { slug: true },
          },
        },
      },
    },
  });

  if (dueTasks.length === 0) {
    return 0;
  }

  const candidateRecords = dueTasks
    .filter((task) => task.dueDate !== null)
    .map((task) => {
      const due = task.dueDate as Date;
      const isOverdue = due.getTime() < nowMs;
      const type: NotificationType = isOverdue
        ? "DEADLINE_OVERDUE"
        : "DEADLINE_SOON";
      const taskKey = `${task.project.key}-${task.number}`;
      const dedupeKey = `${isOverdue ? "overdue" : "soon"}:${task.id}:${userId}:${dayStamp}`;

      return {
        userId,
        actorId: null,
        taskId: task.id,
        type,
        title: isOverdue ? "Просрочен дедлайн задачи" : "Скоро дедлайн",
        message: isOverdue
          ? `Задача ${taskKey} «${task.title}» просрочена`
          : `До срока по задаче ${taskKey} «${task.title}» осталось меньше 24 часов`,
        linkUrl: buildTaskLinkUrl(
          task.project.workspace.slug,
          task.project.key,
          task.number
        ),
        dedupeKey,
      };
    });

  if (candidateRecords.length === 0) {
    return 0;
  }

  const created = await prisma.notification.createMany({
    data: candidateRecords,
    skipDuplicates: true,
  });

  if (created.count > 0) {
    publishUserNotificationEvent({
      userId,
      type: "notification.created",
      unreadDelta: created.count,
    });
  }

  return created.count;
}

export async function syncDeadlineNotificationsForAllUsers(): Promise<number> {
  const nowMs = Date.now();
  const soonThreshold = new Date(nowMs + SOON_WINDOW_MS);

  const assignees = await prisma.taskAssignee.findMany({
    where: {
      task: {
        completedAt: null,
        column: { isDone: false },
        dueDate: { not: null, lte: soonThreshold },
      },
    },
    select: { userId: true },
    distinct: ["userId"],
  });

  let totalCreated = 0;
  for (const row of assignees) {
    totalCreated += await syncDeadlineNotificationsForUser(row.userId, {
      force: true,
    });
  }

  return totalCreated;
}
