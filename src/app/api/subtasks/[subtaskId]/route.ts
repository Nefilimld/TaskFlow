import { reindexTaskSubtasks } from "@/lib/board/queries";
import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireTaskAccess } from "@/lib/rbac";
import { getClientMutationId, publishProjectEvent } from "@/lib/realtime";
import { updateSubtaskSchema } from "@/lib/validations/board";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ subtaskId: string }> }
) {
  try {
    assertSameOrigin(request);
    await requireAuth();
    const { subtaskId } = await context.params;

    const existing = await prisma.subtask.findUnique({
      where: { id: subtaskId },
      select: { id: true, taskId: true, title: true, isCompleted: true },
    });

    if (!existing) {
      throw new AppError("NOT_FOUND", "Подзадача не найдена", 404);
    }

    const access = await requireTaskAccess(existing.taskId, "subtask:manage");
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

    const parsed = updateSubtaskSchema.parse(rawBody);

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.subtask.update({
        where: { id: subtaskId },
        data: {
          ...(parsed.title !== undefined ? { title: parsed.title } : {}),
          ...(parsed.isCompleted !== undefined
            ? { isCompleted: parsed.isCompleted }
            : {}),
        },
        select: {
          id: true,
          taskId: true,
          title: true,
          isCompleted: true,
          position: true,
        },
      });

      if (
        parsed.isCompleted !== undefined &&
        parsed.isCompleted !== existing.isCompleted
      ) {
        await tx.activityLog.create({
          data: {
            taskId: existing.taskId,
            actorId: access.user.id,
            action: "SUBTASK_TOGGLED",
            metadata: {
              title: updated.title,
              isCompleted: updated.isCompleted,
            },
          },
        });
      }

      const [subtaskTotal, subtaskCompleted] = await Promise.all([
        tx.subtask.count({ where: { taskId: existing.taskId } }),
        tx.subtask.count({
          where: { taskId: existing.taskId, isCompleted: true },
        }),
      ]);

      return { subtask: updated, subtaskTotal, subtaskCompleted };
    });

    publishProjectEvent({
      type: "subtask.changed",
      projectId: access.project.id,
      taskId: existing.taskId,
      actorId: access.user.id,
      mutationId,
    });

    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ subtaskId: string }> }
) {
  try {
    assertSameOrigin(request);
    await requireAuth();
    const { subtaskId } = await context.params;

    const existing = await prisma.subtask.findUnique({
      where: { id: subtaskId },
      select: { id: true, taskId: true, title: true },
    });

    if (!existing) {
      throw new AppError("NOT_FOUND", "Подзадача не найдена", 404);
    }

    const access = await requireTaskAccess(existing.taskId, "subtask:manage");
    const mutationId = getClientMutationId(request);

    const counts = await prisma.$transaction(async (tx) => {
      await tx.subtask.delete({ where: { id: subtaskId } });
      await reindexTaskSubtasks(tx, existing.taskId);

      await tx.activityLog.create({
        data: {
          taskId: existing.taskId,
          actorId: access.user.id,
          action: "SUBTASK_DELETED",
          metadata: { title: existing.title },
        },
      });

      const [subtaskTotal, subtaskCompleted] = await Promise.all([
        tx.subtask.count({ where: { taskId: existing.taskId } }),
        tx.subtask.count({
          where: { taskId: existing.taskId, isCompleted: true },
        }),
      ]);

      return { subtaskTotal, subtaskCompleted };
    });

    publishProjectEvent({
      type: "subtask.changed",
      projectId: access.project.id,
      taskId: existing.taskId,
      actorId: access.user.id,
      mutationId,
    });

    return jsonSuccess({ deleted: true, subtaskId, ...counts });
  } catch (error) {
    return handleApiError(error);
  }
}
