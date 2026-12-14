import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { canManageOwnedResource, requireAuth, requireTaskAccess } from "@/lib/rbac";
import { getClientMutationId, publishProjectEvent } from "@/lib/realtime";
import { storageAdapter } from "@/lib/storage/local";

export const runtime = "nodejs";

export async function DELETE(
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
        uploaderId: true,
        name: true,
        storageKey: true,
      },
    });

    if (!attachment) {
      throw new AppError("NOT_FOUND", "Вложение не найдено", 404);
    }

    const access = await requireTaskAccess(attachment.taskId, "workspace:read");
    const mutationId = getClientMutationId(request);
    if (
      !canManageOwnedResource(
        access.membership.role,
        attachment.uploaderId,
        access.user.id,
        "attachment:moderate"
      )
    ) {
      throw new AppError(
        "FORBIDDEN",
        "Недостаточно прав для удаления этого вложения",
        403
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const wasCover = access.task.coverAttachmentId === attachment.id;
      if (wasCover) {
        await tx.task.update({
          where: { id: attachment.taskId },
          data: {
            coverAttachmentId: null,
            coverUrl: null,
          },
        });
      }

      await tx.attachment.delete({ where: { id: attachment.id } });

      await tx.activityLog.create({
        data: {
          taskId: attachment.taskId,
          actorId: access.user.id,
          action: "ATTACHMENT_REMOVED",
          metadata: { name: attachment.name },
        },
      });

      const attachmentCount = await tx.attachment.count({
        where: { taskId: attachment.taskId },
      });

      return {
        wasCover,
        attachmentCount,
      };
    });

    if (attachment.storageKey) {
      await storageAdapter.delete(attachment.storageKey);
    }

    publishProjectEvent({
      type: "attachment.changed",
      projectId: access.project.id,
      taskId: attachment.taskId,
      actorId: access.user.id,
      mutationId,
    });

    return jsonSuccess({
      deleted: true,
      attachmentId: attachment.id,
      attachmentCount: result.attachmentCount,
      coverCleared: result.wasCover,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
