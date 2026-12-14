import type { Prisma } from "@prisma/client";

const MENTION_REGEX = /(?:^|[\s(])@([a-zA-Z0-9_]{2,32})/g;

export function extractMentionUsernames(body: string): string[] {
  const usernames = new Set<string>();
  let match: RegExpExecArray | null = MENTION_REGEX.exec(body);

  while (match !== null) {
    const username = match[1]?.toLowerCase();
    if (username) {
      usernames.add(username);
    }
    match = MENTION_REGEX.exec(body);
  }

  MENTION_REGEX.lastIndex = 0;
  return Array.from(usernames);
}

export function buildTaskLinkUrl(
  workspaceSlug: string,
  projectKey: string,
  taskNumber: number
): string {
  return `/w/${workspaceSlug}/projects/${projectKey}/board?task=${projectKey}-${taskNumber}`;
}

export async function resolveMentionedWorkspaceUsers(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  body: string,
  explicitUserIds?: readonly string[]
): Promise<Array<{ id: string; username: string; name: string }>> {
  const usernames = extractMentionUsernames(body);
  const explicitIds = Array.from(new Set(explicitUserIds ?? []));

  if (usernames.length === 0 && explicitIds.length === 0) {
    return [];
  }

  const members = await tx.workspaceMember.findMany({
    where: {
      workspaceId,
      user: {
        OR: [
          ...(usernames.length > 0 ? [{ username: { in: usernames } }] : []),
          ...(explicitIds.length > 0 ? [{ id: { in: explicitIds } }] : []),
        ],
      },
    },
    select: {
      user: {
        select: {
          id: true,
          username: true,
          name: true,
        },
      },
    },
  });

  const uniqueById = new Map<
    string,
    { id: string; username: string; name: string }
  >();
  for (const member of members) {
    uniqueById.set(member.user.id, member.user);
  }

  return Array.from(uniqueById.values());
}

export async function notifyTaskAssignees(
  tx: Prisma.TransactionClient,
  params: {
    actorId: string;
    actorName: string;
    recipientIds: readonly string[];
    taskId: string;
    taskKey: string;
    taskTitle: string;
    linkUrl: string;
  }
): Promise<void> {
  const recipients = Array.from(new Set(params.recipientIds)).filter(
    (userId) => userId !== params.actorId
  );

  if (recipients.length === 0) {
    return;
  }

  await tx.notification.createMany({
    data: recipients.map((userId) => ({
      userId,
      actorId: params.actorId,
      taskId: params.taskId,
      type: "TASK_ASSIGNED",
      title: "Назначена задача",
      message: `${params.actorName} назначил(а) вас на задачу ${params.taskKey} «${params.taskTitle}»`,
      linkUrl: params.linkUrl,
    })),
  });
}

export async function notifyCommentMentions(
  tx: Prisma.TransactionClient,
  params: {
    actorId: string;
    actorName: string;
    recipientIds: readonly string[];
    taskId: string;
    taskKey: string;
    linkUrl: string;
  }
): Promise<void> {
  const recipients = Array.from(new Set(params.recipientIds)).filter(
    (userId) => userId !== params.actorId
  );

  if (recipients.length === 0) {
    return;
  }

  await tx.notification.createMany({
    data: recipients.map((userId) => ({
      userId,
      actorId: params.actorId,
      taskId: params.taskId,
      type: "COMMENT_MENTION",
      title: "Упоминание в комментарии",
      message: `${params.actorName} упомянул(а) вас в задаче ${params.taskKey}`,
      linkUrl: params.linkUrl,
    })),
  });
}
