import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireProjectAccess } from "@/lib/rbac";
import { getClientMutationId, publishProjectEvent } from "@/lib/realtime";
import { reorderColumnsSchema } from "@/lib/validations/board";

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

    const parsed = reorderColumnsSchema.parse(rawBody);
    const access = await requireProjectAccess(parsed.projectId, "column:manage");
    const mutationId = getClientMutationId(request);

    const uniqueIds = new Set(parsed.orderedColumnIds);
    if (uniqueIds.size !== parsed.orderedColumnIds.length) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Список колонок содержит повторяющиеся идентификаторы",
        400
      );
    }

    await prisma.$transaction(async (tx) => {
      const existingColumns = await tx.boardColumn.findMany({
        where: { projectId: parsed.projectId },
        select: { id: true },
      });

      if (existingColumns.length !== parsed.orderedColumnIds.length) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Необходимо передать полный список колонок проекта",
          400
        );
      }

      const existingSet = new Set(existingColumns.map((col) => col.id));
      for (const id of parsed.orderedColumnIds) {
        if (!existingSet.has(id)) {
          throw new AppError(
            "VALIDATION_ERROR",
            "Передана колонка, не принадлежащая этому проекту",
            400
          );
        }
      }

      for (let index = 0; index < parsed.orderedColumnIds.length; index += 1) {
        const columnId = parsed.orderedColumnIds[index]!;
        await tx.boardColumn.update({
          where: { id: columnId },
          data: { position: index },
        });
      }
    });

    publishProjectEvent({
      type: "column.reordered",
      projectId: parsed.projectId,
      actorId: access.user.id,
      mutationId,
    });

    return jsonSuccess({
      projectId: parsed.projectId,
      orderedColumnIds: parsed.orderedColumnIds,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
