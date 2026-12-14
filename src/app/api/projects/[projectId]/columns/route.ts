import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireProjectAccess } from "@/lib/rbac";
import { getClientMutationId, publishProjectEvent } from "@/lib/realtime";
import { createColumnSchema } from "@/lib/validations/board";

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { projectId } = await context.params;
    const access = await requireProjectAccess(projectId, "column:manage");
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

    const parsed = createColumnSchema.parse(rawBody);

    const created = await prisma.$transaction(async (tx) => {
      const lastColumn = await tx.boardColumn.findFirst({
        where: { projectId },
        orderBy: { position: "desc" },
        select: { position: true },
      });

      const nextPosition = lastColumn ? lastColumn.position + 1 : 0;

      return tx.boardColumn.create({
        data: {
          projectId,
          name: parsed.name,
          color: parsed.color,
          isDone: parsed.isDone,
          wipLimit: parsed.wipLimit ?? null,
          position: nextPosition,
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
    });

    publishProjectEvent({
      type: "column.created",
      projectId,
      actorId: access.user.id,
      mutationId,
    });

    return jsonSuccess(
      {
        ...created,
        tasks: [],
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
