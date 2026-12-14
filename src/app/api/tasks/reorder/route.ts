import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireTaskAccess } from "@/lib/rbac";
import { getClientMutationId, publishProjectEvent } from "@/lib/realtime";
import { reorderTaskSchema } from "@/lib/validations/board";

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);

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

    const parsed = reorderTaskSchema.parse(rawBody);
    const access = await requireTaskAccess(parsed.taskId, "task:move");
    const mutationId = getClientMutationId(request);

    const result = await prisma.$transaction(async (tx) => {
      const [task, targetColumn, sourceColumn] = await Promise.all([
        tx.task.findUnique({
          where: { id: parsed.taskId },
          select: {
            id: true,
            projectId: true,
            columnId: true,
            completedAt: true,
          },
        }),
        tx.boardColumn.findUnique({
          where: { id: parsed.targetColumnId },
          select: {
            id: true,
            projectId: true,
            name: true,
            isDone: true,
          },
        }),
        tx.boardColumn.findUnique({
          where: { id: access.task.columnId },
          select: {
            id: true,
            name: true,
            isDone: true,
          },
        }),
      ]);

      if (!task || !sourceColumn) {
        throw new AppError("NOT_FOUND", "Задача не найдена", 404);
      }

      if (!targetColumn || targetColumn.projectId !== task.projectId) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Целевая колонка не принадлежит этому проекту",
          400
        );
      }

      const sourceColumnId = task.columnId;
      const isSameColumn = sourceColumnId === targetColumn.id;

      let nextCompletedAt: Date | null = task.completedAt;
      if (!isSameColumn) {
        if (targetColumn.isDone && !sourceColumn.isDone) {
          nextCompletedAt = new Date();
        } else if (!targetColumn.isDone && sourceColumn.isDone) {
          nextCompletedAt = null;
        }
      }

      if (isSameColumn) {
        const siblings = await tx.task.findMany({
          where: { columnId: sourceColumnId },
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
          select: { id: true },
        });

        const orderedIds = siblings
          .map((item) => item.id)
          .filter((id) => id !== task.id);
        const clampedIndex = Math.max(
          0,
          Math.min(parsed.targetIndex, orderedIds.length)
        );
        orderedIds.splice(clampedIndex, 0, task.id);

        for (let idx = 0; idx < orderedIds.length; idx += 1) {
          await tx.task.update({
            where: { id: orderedIds[idx]! },
            data: { position: idx },
          });
        }

        return {
          taskId: task.id,
          sourceColumnId,
          columnId: targetColumn.id,
          position: clampedIndex,
          completedAt: nextCompletedAt ? nextCompletedAt.toISOString() : null,
        };
      }

      const [sourceSiblings, targetSiblings] = await Promise.all([
        tx.task.findMany({
          where: { columnId: sourceColumnId, id: { not: task.id } },
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
          select: { id: true },
        }),
        tx.task.findMany({
          where: { columnId: targetColumn.id, id: { not: task.id } },
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
          select: { id: true },
        }),
      ]);

      for (let idx = 0; idx < sourceSiblings.length; idx += 1) {
        await tx.task.update({
          where: { id: sourceSiblings[idx]!.id },
          data: { position: idx },
        });
      }

      const targetIds = targetSiblings.map((item) => item.id);
      const clampedIndex = Math.max(
        0,
        Math.min(parsed.targetIndex, targetIds.length)
      );
      targetIds.splice(clampedIndex, 0, task.id);

      for (let idx = 0; idx < targetIds.length; idx += 1) {
        const currentId = targetIds[idx]!;
        if (currentId === task.id) {
          await tx.task.update({
            where: { id: currentId },
            data: {
              columnId: targetColumn.id,
              position: idx,
              completedAt: nextCompletedAt,
            },
          });
        } else {
          await tx.task.update({
            where: { id: currentId },
            data: { position: idx },
          });
        }
      }

      const action =
        targetColumn.isDone && !sourceColumn.isDone
          ? "TASK_COMPLETED"
          : !targetColumn.isDone && sourceColumn.isDone
            ? "TASK_REOPENED"
            : "TASK_MOVED";

      await tx.activityLog.create({
        data: {
          taskId: task.id,
          actorId: access.user.id,
          action,
          metadata: {
            fromColumn: sourceColumn.name,
            toColumn: targetColumn.name,
          },
        },
      });

      return {
        taskId: task.id,
        sourceColumnId,
        columnId: targetColumn.id,
        position: clampedIndex,
        completedAt: nextCompletedAt ? nextCompletedAt.toISOString() : null,
      };
    });

    publishProjectEvent({
      type: "task.moved",
      projectId: access.project.id,
      taskId: parsed.taskId,
      actorId: access.user.id,
      mutationId,
    });

    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
