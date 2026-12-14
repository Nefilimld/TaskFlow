import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { ProjectAccessContext } from "@/lib/rbac";
import { isPreviewableImageMime } from "@/lib/storage/validation";
import type {
  BoardTaskCardDto,
  ProjectBoardSnapshot,
  TaskDetailDto,
} from "@/types/board";

export const taskCardSelect = {
  id: true,
  projectId: true,
  columnId: true,
  number: true,
  title: true,
  description: true,
  priority: true,
  position: true,
  dueDate: true,
  completedAt: true,
  coverUrl: true,
  creatorId: true,
  assignees: {
    orderBy: { assignedAt: "asc" },
    select: {
      user: {
        select: {
          id: true,
          name: true,
          username: true,
          image: true,
          title: true,
        },
      },
    },
  },
  tags: {
    select: {
      tag: {
        select: {
          id: true,
          name: true,
          color: true,
        },
      },
    },
  },
  subtasks: {
    select: {
      isCompleted: true,
    },
  },
  _count: {
    select: {
      comments: true,
      attachments: true,
    },
  },
} satisfies Prisma.TaskSelect;

type RawTaskCard = Prisma.TaskGetPayload<{ select: typeof taskCardSelect }>;

export function mapTaskToCardDto(task: RawTaskCard): BoardTaskCardDto {
  const subtaskTotal = task.subtasks.length;
  const subtaskCompleted = task.subtasks.filter((s) => s.isCompleted).length;

  return {
    id: task.id,
    projectId: task.projectId,
    columnId: task.columnId,
    number: task.number,
    title: task.title,
    description: task.description,
    priority: task.priority,
    position: task.position,
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    coverUrl: task.coverUrl,
    creatorId: task.creatorId,
    assignees: task.assignees.map((item) => item.user),
    tags: task.tags.map((item) => item.tag),
    subtaskTotal,
    subtaskCompleted,
    commentCount: task._count.comments,
    attachmentCount: task._count.attachments,
  };
}

export async function getProjectBoardSnapshot(
  access: ProjectAccessContext
): Promise<ProjectBoardSnapshot> {
  const [columnsRaw, membersRaw, tagsRaw] = await Promise.all([
    prisma.boardColumn.findMany({
      where: { projectId: access.project.id },
      orderBy: { position: "asc" },
      select: {
        id: true,
        projectId: true,
        name: true,
        color: true,
        position: true,
        isDone: true,
        wipLimit: true,
        tasks: {
          orderBy: { position: "asc" },
          select: taskCardSelect,
        },
      },
    }),
    prisma.workspaceMember.findMany({
      where: { workspaceId: access.workspace.id },
      orderBy: { joinedAt: "asc" },
      select: {
        role: true,
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            image: true,
            title: true,
          },
        },
      },
    }),
    prisma.tag.findMany({
      where: { workspaceId: access.workspace.id },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        color: true,
      },
    }),
  ]);

  return {
    workspace: {
      id: access.workspace.id,
      name: access.workspace.name,
      slug: access.workspace.slug,
    },
    project: {
      id: access.project.id,
      name: access.project.name,
      key: access.project.key,
      color: access.project.color,
    },
    currentUserId: access.user.id,
    currentRole: access.membership.role,
    members: membersRaw.map((item) => ({
      ...item.user,
      role: item.role,
    })),
    tags: tagsRaw,
    columns: columnsRaw.map((column) => ({
      id: column.id,
      projectId: column.projectId,
      name: column.name,
      color: column.color,
      position: column.position,
      isDone: column.isDone,
      wipLimit: column.wipLimit,
      tasks: column.tasks.map(mapTaskToCardDto),
    })),
  };
}

export async function getTaskDetail(
  taskId: string
): Promise<TaskDetailDto | null> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      projectId: true,
      columnId: true,
      number: true,
      title: true,
      description: true,
      priority: true,
      position: true,
      dueDate: true,
      completedAt: true,
      coverUrl: true,
      coverAttachmentId: true,
      createdAt: true,
      updatedAt: true,
      project: {
        select: {
          key: true,
          workspaceId: true,
          workspace: {
            select: {
              slug: true,
            },
          },
        },
      },
      column: {
        select: {
          name: true,
          isDone: true,
        },
      },
      creator: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
      assignees: {
        orderBy: { assignedAt: "asc" },
        select: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              image: true,
              title: true,
            },
          },
        },
      },
      tags: {
        select: {
          tag: {
            select: {
              id: true,
              name: true,
              color: true,
            },
          },
        },
      },
      subtasks: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          taskId: true,
          title: true,
          isCompleted: true,
          position: true,
        },
      },
      comments: {
        orderBy: { createdAt: "asc" },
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
      },
      attachments: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          taskId: true,
          type: true,
          name: true,
          url: true,
          mimeType: true,
          sizeBytes: true,
          domain: true,
          createdAt: true,
          uploader: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },
        },
      },
      activities: {
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          taskId: true,
          action: true,
          metadata: true,
          createdAt: true,
          actor: {
            select: {
              id: true,
              name: true,
              username: true,
              image: true,
            },
          },
        },
      },
    },
  });

  if (!task) {
    return null;
  }

  return {
    id: task.id,
    projectId: task.projectId,
    projectKey: task.project.key,
    workspaceId: task.project.workspaceId,
    workspaceSlug: task.project.workspace.slug,
    columnId: task.columnId,
    columnName: task.column.name,
    isDone: task.column.isDone,
    number: task.number,
    title: task.title,
    description: task.description,
    priority: task.priority,
    position: task.position,
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    coverUrl: task.coverUrl,
    coverAttachmentId: task.coverAttachmentId,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    creator: task.creator,
    assignees: task.assignees.map((item) => item.user),
    tags: task.tags.map((item) => item.tag),
    subtasks: task.subtasks,
    comments: task.comments.map((comment) => ({
      id: comment.id,
      taskId: comment.taskId,
      body: comment.body,
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
      author: comment.author,
      mentions: comment.mentions.map((m) => m.user),
    })),
    attachments: task.attachments.map((att) => {
      const downloadUrl =
        att.type === "FILE" ? `/api/attachments/${att.id}/download` : null;
      const previewUrl =
        att.type === "FILE" && isPreviewableImageMime(att.mimeType)
          ? `/api/attachments/${att.id}/download?inline=1`
          : null;

      return {
        id: att.id,
        taskId: att.taskId,
        type: att.type,
        name: att.name,
        url: att.url,
        downloadUrl,
        previewUrl,
        mimeType: att.mimeType,
        sizeBytes: att.sizeBytes,
        domain: att.domain,
        isCover: task.coverAttachmentId === att.id,
        createdAt: att.createdAt.toISOString(),
        uploader: att.uploader,
      };
    }),
    activities: task.activities.map((act) => ({
      id: act.id,
      taskId: act.taskId,
      action: act.action,
      metadata:
        act.metadata &&
        typeof act.metadata === "object" &&
        !Array.isArray(act.metadata)
          ? (act.metadata as Record<string, unknown>)
          : {},
      createdAt: act.createdAt.toISOString(),
      actor: act.actor,
    })),
  };
}

export async function reindexColumnTasks(
  tx: Prisma.TransactionClient,
  columnId: string
): Promise<void> {
  const tasks = await tx.task.findMany({
    where: { columnId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true, position: true },
  });

  for (let idx = 0; idx < tasks.length; idx += 1) {
    const item = tasks[idx]!;
    if (item.position !== idx) {
      await tx.task.update({
        where: { id: item.id },
        data: { position: idx },
      });
    }
  }
}

export async function reindexProjectColumns(
  tx: Prisma.TransactionClient,
  projectId: string
): Promise<void> {
  const columns = await tx.boardColumn.findMany({
    where: { projectId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true, position: true },
  });

  for (let idx = 0; idx < columns.length; idx += 1) {
    const item = columns[idx]!;
    if (item.position !== idx) {
      await tx.boardColumn.update({
        where: { id: item.id },
        data: { position: idx },
      });
    }
  }
}

export async function reindexTaskSubtasks(
  tx: Prisma.TransactionClient,
  taskId: string
): Promise<void> {
  const subtasks = await tx.subtask.findMany({
    where: { taskId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true, position: true },
  });

  for (let idx = 0; idx < subtasks.length; idx += 1) {
    const item = subtasks[idx]!;
    if (item.position !== idx) {
      await tx.subtask.update({
        where: { id: item.id },
        data: { position: idx },
      });
    }
  }
}
