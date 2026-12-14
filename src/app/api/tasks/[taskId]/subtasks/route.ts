import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireTaskAccess } from "@/lib/rbac";
import { getClientMutationId, publishProjectEvent } from "@/lib/realtime";
import { createSubtaskSchema } from "@/lib/validations/board";

export async function POST(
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

    const parsed = createSubtaskSchema.parse(rawBody);
    const titles = "items" in parsed ? parsed.items : [parsed.title];

    const result = await prisma.$transaction(async (tx) => {
      const last = await tx.subtask.findFirst({
        where: { taskId },
        orderBy: { position: "desc" },
        select: { position: true },
      });

      let nextPosition = last ? last.position + 1 : 0;
      const created = [];

      for (const title of titles) {
        const subtask = await tx.subtask.create({
          data: {
            taskId,
            title,
            position: nextPosition,
            isCompleted: false,
          },
          select: {
            id: true,
            taskId: true,
            title: true,
            isCompleted: true,
            position: true,
          },
        });
        created.push(subtask);
        nextPosition += 1;
      }

      await tx.activityLog.createMany({
        data: created.map((item) => ({
          taskId,
          actorId: access.user.id,
          action: "SUBTASK_CREATED",
          metadata: { title: item.title },
        })),
      });

      const [subtaskTotal, subtaskCompleted] = await Promise.all([
        tx.subtask.count({ where: { taskId } }),
        tx.subtask.count({ where: { taskId, isCompleted: true } }),
      ]);

      return {
        created,
        subtaskTotal,
        subtaskCompleted,
      };
    });

    publishProjectEvent({
      type: "subtask.changed",
      projectId: access.project.id,
      taskId,
      actorId: access.user.id,
      mutationId,
    });

    return jsonSuccess(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
