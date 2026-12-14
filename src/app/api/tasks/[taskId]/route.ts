import type { Prisma } from "@prisma/client";
import {
  getTaskDetail,
  mapTaskToCardDto,
  reindexColumnTasks,
  taskCardSelect,
} from "@/lib/board/queries";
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
  requireTaskAccess,
} from "@/lib/rbac";
import {
  getClientMutationId,
  publishProjectEvent,
  publishUserNotificationEvents,
} from "@/lib/realtime";
import { storageAdapter } from "@/lib/storage/local";
import { isPreviewableImageMime } from "@/lib/storage/validation";
import { updateTaskSchema } from "@/lib/validations/board";

export async function GET(
  _request: Request,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await context.params;
    await requireTaskAccess(taskId, "workspace:read");

    const detail = await getTaskDetail(taskId);
    if (!detail) {
      throw new AppError("NOT_FOUND", "Задача не найдена", 404);
    }

    return jsonSuccess(detail);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { taskId } = await context.params;
    const access = await requireTaskAccess(taskId, "task:update");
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

    const parsed = updateTaskSchema.parse(rawBody);

    let parsedDueDate: Date | null | undefined = undefined;
    if (parsed.dueDate !== undefined) {
      if (parsed.dueDate === null) {
        parsedDueDate = null;
      } else {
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
    }

    const uniqueAssigneeIds =
      parsed.assigneeIds !== undefined
        ? Array.from(new Set(parsed.assigneeIds))
        : undefined;
    const uniqueTagIds =
      parsed.tagIds !== undefined
        ? Array.from(new Set(parsed.tagIds))
        : undefined;

    await Promise.all([
      uniqueAssigneeIds
        ? assertUsersInWorkspace(access.workspace.id, uniqueAssigneeIds)
        : Promise.resolve(),
      uniqueTagIds
        ? assertTagsInWorkspace(access.workspace.id, uniqueTagIds)
        : Promise.resolve(),
    ]);

    const addedAssigneeIds = await prisma.$transaction(async (tx) => {
      const current = await tx.task.findUnique({
        where: { id: taskId },
        select: {
          id: true,
          projectId: true,
          columnId: true,
          number: true,
          title: true,
          description: true,
          priority: true,
          dueDate: true,
          completedAt: true,
          coverUrl: true,
          coverAttachmentId: true,
          column: {
            select: { name: true, isDone: true },
          },
          assignees: {
            select: {
              userId: true,
              user: { select: { name: true } },
            },
          },
          tags: {
            select: {
              tagId: true,
              tag: { select: { name: true } },
            },
          },
        },
      });

      if (!current) {
        throw new AppError("NOT_FOUND", "Задача не найдена", 404);
      }

      const updateData: Prisma.TaskUncheckedUpdateInput = {};
      const logs: Array<{
        action:
          | "TASK_UPDATED"
          | "TASK_MOVED"
          | "TASK_COMPLETED"
          | "TASK_REOPENED"
          | "PRIORITY_CHANGED"
          | "DUE_DATE_CHANGED"
          | "ASSIGNEE_ADDED"
          | "ASSIGNEE_REMOVED"
          | "TAG_ADDED"
          | "TAG_REMOVED"
          | "COVER_UPDATED";
        metadata: Prisma.InputJsonValue;
      }> = [];

      if (parsed.title !== undefined && parsed.title !== current.title) {
        updateData.title = parsed.title;
        logs.push({
          action: "TASK_UPDATED",
          metadata: { field: "title", from: current.title, to: parsed.title },
        });
      }

      if (
        parsed.description !== undefined &&
        parsed.description !== current.description
      ) {
        updateData.description = parsed.description;
        logs.push({
          action: "TASK_UPDATED",
          metadata: { field: "description" },
        });
      }

      if (
        parsed.priority !== undefined &&
        parsed.priority !== current.priority
      ) {
        updateData.priority = parsed.priority;
        logs.push({
          action: "PRIORITY_CHANGED",
          metadata: { from: current.priority, to: parsed.priority },
        });
      }

      if (parsedDueDate !== undefined) {
        const currentIso = current.dueDate ? current.dueDate.toISOString() : null;
        const nextIso = parsedDueDate ? parsedDueDate.toISOString() : null;
        if (currentIso !== nextIso) {
          updateData.dueDate = parsedDueDate;
          logs.push({
            action: "DUE_DATE_CHANGED",
            metadata: { from: currentIso, to: nextIso },
          });
        }
      }

      let movedFromColumnId: string | null = null;
      if (parsed.columnId !== undefined && parsed.columnId !== current.columnId) {
        const targetColumn = await tx.boardColumn.findUnique({
          where: { id: parsed.columnId },
          select: { id: true, projectId: true, name: true, isDone: true },
        });

        if (!targetColumn || targetColumn.projectId !== current.projectId) {
          throw new AppError(
            "VALIDATION_ERROR",
            "Целевая колонка не принадлежит этому проекту",
            400
          );
        }

        const lastTargetTask = await tx.task.findFirst({
          where: { columnId: targetColumn.id },
          orderBy: { position: "desc" },
          select: { position: true },
        });

        movedFromColumnId = current.columnId;
        updateData.columnId = targetColumn.id;
        updateData.position = lastTargetTask ? lastTargetTask.position + 1 : 0;

        if (targetColumn.isDone && !current.column.isDone) {
          updateData.completedAt = new Date();
          logs.push({
            action: "TASK_COMPLETED",
            metadata: {
              fromColumn: current.column.name,
              toColumn: targetColumn.name,
            },
          });
        } else if (!targetColumn.isDone && current.column.isDone) {
          updateData.completedAt = null;
          logs.push({
            action: "TASK_REOPENED",
            metadata: {
              fromColumn: current.column.name,
              toColumn: targetColumn.name,
            },
          });
        } else {
          logs.push({
            action: "TASK_MOVED",
            metadata: {
              fromColumn: current.column.name,
              toColumn: targetColumn.name,
            },
          });
        }
      }

      if (parsed.coverUrl !== undefined) {
        if (parsed.coverUrl === null) {
          updateData.coverUrl = null;
          updateData.coverAttachmentId = null;
        } else if (parsed.coverUrl.startsWith("/api/attachments/")) {
          const match =
            /^\/api\/attachments\/([a-zA-Z0-9_-]+)\/download\?inline=1$/.exec(
              parsed.coverUrl
            );
          const attachmentId = match?.[1];
          const att = attachmentId
            ? await tx.attachment.findUnique({
                where: { id: attachmentId },
                select: { id: true, taskId: true, mimeType: true },
              })
            : null;

          if (
            !att ||
            att.taskId !== taskId ||
            !isPreviewableImageMime(att.mimeType)
          ) {
            throw new AppError(
              "VALIDATION_ERROR",
              "Обложкой может быть только изображение, прикреплённое к этой задаче",
              400
            );
          }

          updateData.coverAttachmentId = att.id;
          updateData.coverUrl = `/api/attachments/${att.id}/download?inline=1`;
        } else {
          updateData.coverUrl = parsed.coverUrl;
          updateData.coverAttachmentId = null;
        }
        logs.push({
          action: "COVER_UPDATED",
          metadata: { coverUrl: updateData.coverUrl ?? null },
        });
      }

      if (parsed.coverAttachmentId !== undefined) {
        if (parsed.coverAttachmentId === null) {
          updateData.coverAttachmentId = null;
          updateData.coverUrl = null;
        } else {
          const att = await tx.attachment.findUnique({
            where: { id: parsed.coverAttachmentId },
            select: { id: true, taskId: true, mimeType: true },
          });

          if (!att || att.taskId !== taskId || !isPreviewableImageMime(att.mimeType)) {
            throw new AppError(
              "VALIDATION_ERROR",
              "Обложкой может быть только изображение, прикреплённое к этой задаче",
              400
            );
          }

          updateData.coverAttachmentId = att.id;
          updateData.coverUrl = `/api/attachments/${att.id}/download?inline=1`;
        }
      }

      if (Object.keys(updateData).length > 0) {
        await tx.task.update({
          where: { id: taskId },
          data: updateData,
        });
      }

      if (movedFromColumnId) {
        await reindexColumnTasks(tx, movedFromColumnId);
      }

      if (uniqueTagIds !== undefined) {
        const currentTagMap = new Map(
          current.tags.map((item) => [item.tagId, item.tag.name])
        );
        const nextTagSet = new Set(uniqueTagIds);
        const removedTagIds = Array.from(currentTagMap.keys()).filter(
          (id) => !nextTagSet.has(id)
        );
        const addedTagIds = uniqueTagIds.filter((id) => !currentTagMap.has(id));

        if (removedTagIds.length > 0) {
          await tx.taskTag.deleteMany({
            where: { taskId, tagId: { in: removedTagIds } },
          });
          for (const removedId of removedTagIds) {
            logs.push({
              action: "TAG_REMOVED",
              metadata: { tagName: currentTagMap.get(removedId) ?? "" },
            });
          }
        }

        if (addedTagIds.length > 0) {
          await tx.taskTag.createMany({
            data: addedTagIds.map((tagId) => ({ taskId, tagId })),
            skipDuplicates: true,
          });
          const addedTags = await tx.tag.findMany({
            where: { id: { in: addedTagIds } },
            select: { name: true },
          });
          for (const tag of addedTags) {
            logs.push({
              action: "TAG_ADDED",
              metadata: { tagName: tag.name },
            });
          }
        }
      }

      let newlyAssignedIds: string[] = [];

      if (uniqueAssigneeIds !== undefined) {
        const currentAssigneeMap = new Map(
          current.assignees.map((item) => [item.userId, item.user.name])
        );
        const nextAssigneeSet = new Set(uniqueAssigneeIds);
        const removedUserIds = Array.from(currentAssigneeMap.keys()).filter(
          (id) => !nextAssigneeSet.has(id)
        );
        const addedUserIds = uniqueAssigneeIds.filter(
          (id) => !currentAssigneeMap.has(id)
        );

        if (!hasPermission(access.membership.role, "task:assign_any")) {
          const invalidChange = [...removedUserIds, ...addedUserIds].some(
            (id) => id !== access.user.id
          );
          if (invalidChange) {
            throw new AppError(
              "FORBIDDEN",
              "Участник может назначать и снимать с задачи только самого себя",
              403
            );
          }
        }

        if (removedUserIds.length > 0) {
          await tx.taskAssignee.deleteMany({
            where: { taskId, userId: { in: removedUserIds } },
          });
          for (const removedId of removedUserIds) {
            logs.push({
              action: "ASSIGNEE_REMOVED",
              metadata: {
                assignee: currentAssigneeMap.get(removedId) ?? "",
              },
            });
          }
        }

        if (addedUserIds.length > 0) {
          await tx.taskAssignee.createMany({
            data: addedUserIds.map((userId) => ({ taskId, userId })),
            skipDuplicates: true,
          });
          const addedUsers = await tx.user.findMany({
            where: { id: { in: addedUserIds } },
            select: { name: true },
          });
          for (const person of addedUsers) {
            logs.push({
              action: "ASSIGNEE_ADDED",
              metadata: { assignee: person.name },
            });
          }

          await notifyTaskAssignees(tx, {
            actorId: access.user.id,
            actorName: access.user.name,
            recipientIds: addedUserIds,
            taskId,
            taskKey: `${access.project.key}-${current.number}`,
            taskTitle: parsed.title ?? current.title,
            linkUrl: buildTaskLinkUrl(
              access.workspace.slug,
              access.project.key,
              current.number
            ),
          });
          newlyAssignedIds = addedUserIds;
        }
      }

      if (logs.length > 0) {
        await tx.activityLog.createMany({
          data: logs.map((entry) => ({
            taskId,
            actorId: access.user.id,
            action: entry.action,
            metadata: entry.metadata,
          })),
        });
      }

      return newlyAssignedIds;
    });

    const [detail, cardRaw] = await Promise.all([
      getTaskDetail(taskId),
      prisma.task.findUnique({ where: { id: taskId }, select: taskCardSelect }),
    ]);

    if (!detail || !cardRaw) {
      throw new AppError("NOT_FOUND", "Задача не найдена", 404);
    }

    publishProjectEvent({
      type: "task.updated",
      projectId: access.project.id,
      taskId,
      actorId: access.user.id,
      mutationId,
    });

    if (addedAssigneeIds.length > 0) {
      publishUserNotificationEvents(addedAssigneeIds, access.user.id);
    }

    return jsonSuccess({
      detail,
      card: mapTaskToCardDto(cardRaw),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { taskId } = await context.params;
    const access = await requireTaskAccess(taskId, "task:delete");
    const mutationId = getClientMutationId(request);

    const fileKeys = await prisma.$transaction(async (tx) => {
      const attachments = await tx.attachment.findMany({
        where: { taskId, storageKey: { not: null } },
        select: { storageKey: true },
      });

      await tx.task.delete({ where: { id: taskId } });
      await reindexColumnTasks(tx, access.task.columnId);

      return attachments
        .map((att) => att.storageKey)
        .filter((key): key is string => Boolean(key));
    });

    await Promise.all(fileKeys.map((key) => storageAdapter.delete(key)));

    publishProjectEvent({
      type: "task.deleted",
      projectId: access.project.id,
      taskId,
      actorId: access.user.id,
      mutationId,
    });

    return jsonSuccess({
      deleted: true,
      taskId,
      columnId: access.task.columnId,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
