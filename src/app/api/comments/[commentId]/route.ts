import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { resolveMentionedWorkspaceUsers } from "@/lib/notifications/service";
import { prisma } from "@/lib/prisma";
import { canManageOwnedResource, requireAuth, requireTaskAccess } from "@/lib/rbac";
import { getClientMutationId, publishProjectEvent } from "@/lib/realtime";
import { updateCommentSchema } from "@/lib/validations/board";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ commentId: string }> }
) {
  try {
    assertSameOrigin(request);
    await requireAuth();
    const { commentId } = await context.params;

    const existing = await prisma.comment.findUnique({
      where: { id: commentId },
      select: { id: true, taskId: true, authorId: true },
    });

    if (!existing) {
      throw new AppError("NOT_FOUND", "Комментарий не найден", 404);
    }

    const access = await requireTaskAccess(existing.taskId, "comment:create");
    const mutationId = getClientMutationId(request);
    if (existing.authorId !== access.user.id) {
      throw new AppError(
        "FORBIDDEN",
        "Редактировать можно только собственные комментарии",
        403
      );
    }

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

    const parsed = updateCommentSchema.parse(rawBody);

    const updated = await prisma.$transaction(async (tx) => {
      const mentionedUsers = await resolveMentionedWorkspaceUsers(
        tx,
        access.workspace.id,
        parsed.body
      );

      await tx.commentMention.deleteMany({ where: { commentId } });
      if (mentionedUsers.length > 0) {
        await tx.commentMention.createMany({
          data: mentionedUsers.map((person) => ({
            commentId,
            userId: person.id,
          })),
          skipDuplicates: true,
        });
      }

      const comment = await tx.comment.update({
        where: { id: commentId },
        data: { body: parsed.body },
        select: {
          id: true,
          taskId: true,
          body: true,
          createdAt: true,
          updatedAt: true,
          author: {
            select: {
              id: true,
              name: true,
              username: true,
              image: true,
              title: true,
            },
          },
          mentions: {
            select: {
              user: {
                select: {
                  id: true,
                  name: true,
                  username: true,
                },
              },
            },
          },
        },
      });

      return {
        id: comment.id,
        taskId: comment.taskId,
        body: comment.body,
        createdAt: comment.createdAt.toISOString(),
        updatedAt: comment.updatedAt.toISOString(),
        author: comment.author,
        mentions: comment.mentions.map((m) => m.user),
      };
    });

    publishProjectEvent({
      type: "comment.changed",
      projectId: access.project.id,
      taskId: existing.taskId,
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
  context: { params: Promise<{ commentId: string }> }
) {
  try {
    assertSameOrigin(request);
    await requireAuth();
    const { commentId } = await context.params;

    const existing = await prisma.comment.findUnique({
      where: { id: commentId },
      select: { id: true, taskId: true, authorId: true },
    });

    if (!existing) {
      throw new AppError("NOT_FOUND", "Комментарий не найден", 404);
    }

    const access = await requireTaskAccess(existing.taskId, "workspace:read");
    const mutationId = getClientMutationId(request);
    if (
      !canManageOwnedResource(
        access.membership.role,
        existing.authorId,
        access.user.id,
        "comment:moderate"
      )
    ) {
      throw new AppError(
        "FORBIDDEN",
        "Недостаточно прав для удаления этого комментария",
        403
      );
    }

    const commentCount = await prisma.$transaction(async (tx) => {
      await tx.comment.delete({ where: { id: commentId } });
      return tx.comment.count({ where: { taskId: existing.taskId } });
    });

    publishProjectEvent({
      type: "comment.changed",
      projectId: access.project.id,
      taskId: existing.taskId,
      actorId: access.user.id,
      mutationId,
    });

    return jsonSuccess({ deleted: true, commentId, commentCount });
  } catch (error) {
    return handleApiError(error);
  }
}
