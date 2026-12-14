import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireTaskAccess } from "@/lib/rbac";
import { getClientMutationId, publishProjectEvent } from "@/lib/realtime";
import { isPreviewableImageMime } from "@/lib/storage/validation";
import { toggleCoverSchema } from "@/lib/validations/board";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ attachmentId: string }> }
) {
  try {
    assertSameOrigin(request);
    await requireAuth();
    const { attachmentId } = await context.params;

    const attachment = await prisma.attachment.findUnique({
      where: { id: attachmentId },
      select: {
        id: true,
        taskId: true,
        type: true,
        mimeType: true,
      },
    });

    if (!attachment) {
      throw new AppError("NOT_FOUND", "Вложение не найдено", 404);
    }

    const access = await requireTaskAccess(attachment.taskId, "task:update");
    const mutationId = getClientMutationId(request);

    if (
      attachment.type !== "FILE" ||
      !isPreviewableImageMime(attachment.mimeType)
    ) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Обложкой задачи можно назначить только изображение PNG, JPEG или WEBP",
        400
      );
    }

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

    const parsed = toggleCoverSchema.parse(rawBody);
    const shouldActivate =
      parsed.active ?? access.task.coverAttachmentId !== attachment.id;

    const nextCoverUrl = shouldActivate
      ? `/api/attachments/${attachment.id}/download?inline=1`
      : null;

    await prisma.$transaction(async (tx) => {
      await tx.task.update({
        where: { id: attachment.taskId },
        data: {
          coverAttachmentId: shouldActivate ? attachment.id : null,
          coverUrl: nextCoverUrl,
        },
      });

      await tx.activityLog.create({
        data: {
          taskId: attachment.taskId,
          actorId: access.user.id,
          action: "COVER_UPDATED",
          metadata: { coverUrl: nextCoverUrl },
        },
      });
    });

    publishProjectEvent({
      type: "attachment.changed",
      projectId: access.project.id,
      taskId: attachment.taskId,
      actorId: access.user.id,
      mutationId,
    });

    return jsonSuccess({
      taskId: attachment.taskId,
      coverAttachmentId: shouldActivate ? attachment.id : null,
      coverUrl: nextCoverUrl,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
