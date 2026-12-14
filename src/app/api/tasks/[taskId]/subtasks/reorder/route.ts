import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireTaskAccess } from "@/lib/rbac";
import { getClientMutationId, publishProjectEvent } from "@/lib/realtime";
import { reorderSubtasksSchema } from "@/lib/validations/board";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { taskId } = await context.params;
    const access = await requireTaskAccess(taskId, "subtask:manage");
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

    const parsed = reorderSubtasksSchema.parse(rawBody);
    const uniqueIds = new Set(parsed.orderedSubtaskIds);
    if (uniqueIds.size !== parsed.orderedSubtaskIds.length) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Список подзадач содержит дубликаты",
        400
      );
    }

    await prisma.$transaction(async (tx) => {
      const existing = await tx.subtask.findMany({
        where: { taskId },
        select: { id: true },
      });

      if (existing.length !== parsed.orderedSubtaskIds.length) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Необходимо передать полный список подзадач",
          400
        );
      }

      const existingSet = new Set(existing.map((s) => s.id));
      for (const id of parsed.orderedSubtaskIds) {
        if (!existingSet.has(id)) {
          throw new AppError(
            "VALIDATION_ERROR",
            "Передана подзадача другой задачи",
            400
          );
        }
      }

      for (let idx = 0; idx < parsed.orderedSubtaskIds.length; idx += 1) {
        await tx.subtask.update({
          where: { id: parsed.orderedSubtaskIds[idx]! },
          data: { position: idx },
        });
      }
    });

    publishProjectEvent({
      type: "subtask.changed",
      projectId: access.project.id,
      taskId,
      actorId: access.user.id,
      mutationId,
    });

    return jsonSuccess({ taskId, orderedSubtaskIds: parsed.orderedSubtaskIds });
  } catch (error) {
    return handleApiError(error);
  }
}
