import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import {
  buildTaskLinkUrl,
  notifyCommentMentions,
  resolveMentionedWorkspaceUsers,
} from "@/lib/notifications/service";
import { prisma } from "@/lib/prisma";
import { requireTaskAccess } from "@/lib/rbac";
import {
  getClientMutationId,
  publishProjectEvent,
  publishUserNotificationEvents,
} from "@/lib/realtime";
import { createCommentSchema } from "@/lib/validations/board";

export async function POST(
  request: Request,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { taskId } = await context.params;
    const access = await requireTaskAccess(taskId, "comment:create");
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

    const parsed = createCommentSchema.parse(rawBody);

    const created = await prisma.$transaction(async (tx) => {
      const mentionedUsers = await resolveMentionedWorkspaceUsers(
        tx,
        access.workspace.id,
        parsed.body,
        parsed.mentionedUserIds
      );

      const comment = await tx.comment.create({
        data: {
          taskId,
          authorId: access.user.id,
          body: parsed.body,
          ...(mentionedUsers.length > 0
            ? {
                mentions: {
                  createMany: {
                    data: mentionedUsers.map((person) => ({
                      userId: person.id,
                    })),
                    skipDuplicates: true,
                  },
                },
              }
            : {}),
        },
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

      await tx.activityLog.create({
        data: {
          taskId,
          actorId: access.user.id,
          action: "COMMENT_ADDED",
          metadata: { commentId: comment.id },
        },
      });

      if (mentionedUsers.length > 0) {
        await notifyCommentMentions(tx, {
          actorId: access.user.id,
          actorName: access.user.name,
          recipientIds: mentionedUsers.map((person) => person.id),
          taskId,
          taskKey: `${access.project.key}-${access.task.number}`,
          linkUrl: buildTaskLinkUrl(
            access.workspace.slug,
            access.project.key,
            access.task.number
          ),
        });
      }

      const commentCount = await tx.comment.count({ where: { taskId } });

      return {
        comment: {
          id: comment.id,
          taskId: comment.taskId,
          body: comment.body,
          createdAt: comment.createdAt.toISOString(),
          updatedAt: comment.updatedAt.toISOString(),
          author: comment.author,
          mentions: comment.mentions.map((m) => m.user),
        },
        commentCount,
        mentionedRecipientIds: mentionedUsers.map((person) => person.id),
      };
    });

    publishProjectEvent({
      type: "comment.changed",
      projectId: access.project.id,
      taskId,
      actorId: access.user.id,
      mutationId,
    });

    if (created.mentionedRecipientIds.length > 0) {
      publishUserNotificationEvents(
        created.mentionedRecipientIds,
        access.user.id
      );
    }

    return jsonSuccess(
      {
        comment: created.comment,
        commentCount: created.commentCount,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
