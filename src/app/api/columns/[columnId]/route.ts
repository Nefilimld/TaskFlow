import { reindexProjectColumns } from "@/lib/board/queries";
import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireColumnAccess } from "@/lib/rbac";
import { getClientMutationId, publishProjectEvent } from "@/lib/realtime";
import {
  deleteColumnSchema,
  updateColumnSchema,
} from "@/lib/validations/board";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ columnId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { columnId } = await context.params;
    const access = await requireColumnAccess(columnId, "column:manage");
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

    const parsed = updateColumnSchema.parse(rawBody);

    const updated = await prisma.$transaction(async (tx) => {
      const column = await tx.boardColumn.update({
        where: { id: columnId },
        data: {
          ...(parsed.name !== undefined ? { name: parsed.name } : {}),
          ...(parsed.color !== undefined ? { color: parsed.color } : {}),
          ...(parsed.isDone !== undefined ? { isDone: parsed.isDone } : {}),
          ...(parsed.wipLimit !== undefined
            ? { wipLimit: parsed.wipLimit }
            : {}),
        },
        select: {
          id: true,
          projectId: true,
          name: true,
          color: true,
          position: true,
          isDone: true,
          wipLimit: true,
        },
      });

      if (
        parsed.isDone !== undefined &&
        parsed.isDone !== access.column.isDone
      ) {
        if (parsed.isDone) {
          await tx.task.updateMany({
            where: { columnId, completedAt: null },
            data: { completedAt: new Date() },
          });
        } else {
          await tx.task.updateMany({
            where: { columnId },
            data: { completedAt: null },
          });
        }
      }

      return column;
    });

    publishProjectEvent({
      type: "column.updated",
      projectId: access.project.id,
      actorId: access.user.id,
      mutationId,
    });

    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ columnId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { columnId } = await context.params;
    const access = await requireColumnAccess(columnId, "column:manage");
    const mutationId = getClientMutationId(request);

    let rawBody: unknown = {};
    const contentLength = request.headers.get("content-length");
    if (contentLength && Number(contentLength) > 0) {
      try {
        rawBody = await request.json();
      } catch {
        throw new AppError(
          "VALIDATION_ERROR",
          "Некорректный формат тела запроса",
          400
        );
      }
    }

    const parsed = deleteColumnSchema.parse(rawBody);

    await prisma.$transaction(async (tx) => {
      const totalColumns = await tx.boardColumn.count({
        where: { projectId: access.project.id },
      });

      if (totalColumns <= 1) {
        throw new AppError(
          "CONFLICT",
          "Нельзя удалить последнюю колонку на доске",
          409
        );
      }

      const columnTasks = await tx.task.findMany({
        where: { columnId },
        orderBy: { position: "asc" },
        select: { id: true, completedAt: true },
      });

      if (columnTasks.length > 0) {
        const moveTargetId = parsed.moveTasksToColumnId;
        if (!moveTargetId || moveTargetId === columnId) {
          throw new AppError(
            "CONFLICT",
            "В колонке есть задачи. Укажите другую колонку для переноса перед удалением",
            409
          );
        }

        const targetColumn = await tx.boardColumn.findUnique({
          where: { id: moveTargetId },
          select: { id: true, projectId: true, isDone: true },
        });

        if (!targetColumn || targetColumn.projectId !== access.project.id) {
          throw new AppError(
            "VALIDATION_ERROR",
            "Целевая колонка для переноса задач не найдена в этом проекте",
            400
          );
        }

        const lastTargetTask = await tx.task.findFirst({
          where: { columnId: targetColumn.id },
          orderBy: { position: "desc" },
          select: { position: true },
        });

        let nextPosition = lastTargetTask ? lastTargetTask.position + 1 : 0;

        for (const task of columnTasks) {
          await tx.task.update({
            where: { id: task.id },
            data: {
              columnId: targetColumn.id,
              position: nextPosition,
              completedAt: targetColumn.isDone
                ? task.completedAt ?? new Date()
                : null,
            },
          });
          nextPosition += 1;
        }
      }

      await tx.boardColumn.delete({
        where: { id: columnId },
      });

      await reindexProjectColumns(tx, access.project.id);
    });

    publishProjectEvent({
      type: "column.deleted",
      projectId: access.project.id,
      actorId: access.user.id,
      mutationId,
    });

    return jsonSuccess({ deleted: true, columnId });
  } catch (error) {
    return handleApiError(error);
  }
}
