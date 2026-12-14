import { mapTaskToCardDto, taskCardSelect } from "@/lib/board/queries";
import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import {
  buildTaskLinkUrl,
  notifyTaskAssignees,
} from "@/lib/notifications/service";
import { prisma } from "@/lib/prisma";
import {
  assertTagsInWorkspace,
  assertUsersInWorkspace,
  hasPermission,
  requireProjectAccess,
} from "@/lib/rbac";
import {
  getClientMutationId,
  publishProjectEvent,
  publishUserNotificationEvents,
} from "@/lib/realtime";
import { createTaskSchema } from "@/lib/validations/board";

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { projectId } = await context.params;
    const access = await requireProjectAccess(projectId, "task:create");
    const mutationId = getClientMutationId(request);

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      throw new AppError(
        "VALIDATION_ERROR",
        "Некорректный формат тела запроса",
        400
      );
    }

    const parsed = createTaskSchema.parse(rawBody);
    const assigneeIds = Array.from(new Set(parsed.assigneeIds ?? []));
    const tagIds = Array.from(new Set(parsed.tagIds ?? []));

    if (
      assigneeIds.length > 0 &&
      !hasPermission(access.membership.role, "task:assign_any")
    ) {
      const hasOtherUsers = assigneeIds.some((id) => id !== access.user.id);
      if (hasOtherUsers) {
        throw new AppError(
          "FORBIDDEN",
          "Участник может назначать на задачу только самого себя",
          403
        );
      }
    }

    await Promise.all([
      assertUsersInWorkspace(access.workspace.id, assigneeIds),
      assertTagsInWorkspace(access.workspace.id, tagIds),
    ]);

    let parsedDueDate: Date | null = null;
    if (parsed.dueDate) {
      const candidate = new Date(parsed.dueDate);
      if (Number.isNaN(candidate.getTime())) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Некорректный формат даты дедлайна",
          400
        );
      }
      parsedDueDate = candidate;
    }

    const createdTask = await prisma.$transaction(async (tx) => {
      const targetColumn = await tx.boardColumn.findUnique({
        where: { id: parsed.columnId },
        select: {
          id: true,
          projectId: true,
          name: true,
          isDone: true,
        },
      });

      if (!targetColumn || targetColumn.projectId !== projectId) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Выбранная колонка не принадлежит этому проекту",
          400
        );
      }

      const updatedProject = await tx.project.update({
        where: { id: projectId },
        data: { taskCounter: { increment: 1 } },
        select: { taskCounter: true },
      });

      const lastTask = await tx.task.findFirst({
        where: { columnId: targetColumn.id },
        orderBy: { position: "desc" },
        select: { position: true },
      });

      const nextPosition = lastTask ? lastTask.position + 1 : 0;

      const task = await tx.task.create({
        data: {
          projectId,
          columnId: targetColumn.id,
          number: updatedProject.taskCounter,
          title: parsed.title,
          description: parsed.description ?? null,
          priority: parsed.priority,
          position: nextPosition,
          dueDate: parsedDueDate,
          completedAt: targetColumn.isDone ? new Date() : null,
          creatorId: access.user.id,
          ...(assigneeIds.length > 0
            ? {
                assignees: {
                  create: assigneeIds.map((userId) => ({ userId })),
                },
              }
            : {}),
          ...(tagIds.length > 0
            ? {
                tags: {
                  create: tagIds.map((tagId) => ({ tagId })),
                },
              }
            : {}),
        },
        select: taskCardSelect,
      });

      await tx.activityLog.create({
        data: {
          taskId: task.id,
          actorId: access.user.id,
          action: "TASK_CREATED",
          metadata: {
            title: task.title,
            columnName: targetColumn.name,
          },
        },
      });

      if (assigneeIds.length > 0) {
        await notifyTaskAssignees(tx, {
          actorId: access.user.id,
          actorName: access.user.name,
          recipientIds: assigneeIds,
          taskId: task.id,
          taskKey: `${access.project.key}-${task.number}`,
          taskTitle: task.title,
          linkUrl: buildTaskLinkUrl(
            access.workspace.slug,
            access.project.key,
            task.number
          ),
        });
      }

      return task;
    });

    publishProjectEvent({
      type: "task.created",
      projectId,
      taskId: createdTask.id,
      actorId: access.user.id,
      mutationId,
    });

    if (assigneeIds.length > 0) {
      publishUserNotificationEvents(assigneeIds, access.user.id);
    }

    return jsonSuccess(mapTaskToCardDto(createdTask), { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
