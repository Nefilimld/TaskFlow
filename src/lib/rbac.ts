import type { Prisma, WorkspaceRole } from "@prisma/client";
import { auth } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export type Permission =
  | "workspace:read"
  | "workspace:update"
  | "workspace:delete"
  | "member:manage"
  | "project:create"
  | "project:update"
  | "project:delete"
  | "column:manage"
  | "tag:create"
  | "tag:delete"
  | "task:create"
  | "task:update"
  | "task:move"
  | "task:delete"
  | "task:assign_any"
  | "task:assign_self"
  | "subtask:manage"
  | "ai:decompose"
  | "comment:create"
  | "comment:moderate"
  | "attachment:create"
  | "attachment:moderate"
  | "analytics:read";

export const ROLE_HIERARCHY: Record<WorkspaceRole, number> = {
  VIEWER: 0,
  MEMBER: 1,
  MANAGER: 2,
  ADMIN: 3,
};

export const ROLE_LABELS_RU: Record<WorkspaceRole, string> = {
  ADMIN: "Администратор",
  MANAGER: "Менеджер",
  MEMBER: "Участник",
  VIEWER: "Наблюдатель",
};

export const ROLE_DESCRIPTIONS_RU: Record<WorkspaceRole, string> = {
  ADMIN: "Полный доступ",
  MANAGER: "Проекты и колонки",
  MEMBER: "Задачи и чек-листы",
  VIEWER: "Только просмотр",
};

export const ROLE_PERMISSIONS: Record<WorkspaceRole, ReadonlySet<Permission>> = {
  ADMIN: new Set<Permission>([
    "workspace:read",
    "workspace:update",
    "workspace:delete",
    "member:manage",
    "project:create",
    "project:update",
    "project:delete",
    "column:manage",
    "tag:create",
    "tag:delete",
    "task:create",
    "task:update",
    "task:move",
    "task:delete",
    "task:assign_any",
    "task:assign_self",
    "subtask:manage",
    "ai:decompose",
    "comment:create",
    "comment:moderate",
    "attachment:create",
    "attachment:moderate",
    "analytics:read",
  ]),
  MANAGER: new Set<Permission>([
    "workspace:read",
    "project:create",
    "project:update",
    "column:manage",
    "tag:create",
    "tag:delete",
    "task:create",
    "task:update",
    "task:move",
    "task:assign_any",
    "task:assign_self",
    "subtask:manage",
    "ai:decompose",
    "comment:create",
    "comment:moderate",
    "attachment:create",
    "attachment:moderate",
    "analytics:read",
  ]),
  MEMBER: new Set<Permission>([
    "workspace:read",
    "tag:create",
    "task:create",
    "task:update",
    "task:move",
    "task:assign_self",
    "subtask:manage",
    "ai:decompose",
    "comment:create",
    "attachment:create",
    "analytics:read",
  ]),
  VIEWER: new Set<Permission>(["workspace:read", "analytics:read"]),
};

export const userPublicSelect = {
  id: true,
  name: true,
  username: true,
  image: true,
  title: true,
  isDemo: true,
} satisfies Prisma.UserSelect;

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  username: string;
  image: string | null;
  title: string | null;
  isDemo: boolean;
}

export interface WorkspaceAccessContext {
  user: AuthenticatedUser;
  workspace: {
    id: string;
    name: string;
    slug: string;
    accentColor: string;
    logoText: string;
  };
  membership: {
    id: string;
    role: WorkspaceRole;
  };
}

export interface ProjectAccessContext extends WorkspaceAccessContext {
  project: {
    id: string;
    workspaceId: string;
    name: string;
    key: string;
    color: string;
    isArchived: boolean;
  };
}

export interface ColumnAccessContext extends ProjectAccessContext {
  column: {
    id: string;
    projectId: string;
    name: string;
    isDone: boolean;
    position: number;
  };
}

export interface TaskAccessContext extends ProjectAccessContext {
  task: {
    id: string;
    projectId: string;
    columnId: string;
    number: number;
    title: string;
    creatorId: string;
    coverAttachmentId: string | null;
  };
}

export function hasPermission(
  role: WorkspaceRole,
  permission: Permission
): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

export function hasMinRole(
  role: WorkspaceRole,
  minRole: WorkspaceRole
): boolean {
  return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[minRole];
}

export function canManageOwnedResource(
  role: WorkspaceRole,
  ownerId: string,
  actorId: string,
  moderatePermission: Permission
): boolean {
  if (hasPermission(role, moderatePermission)) {
    return true;
  }

  return role === "MEMBER" && ownerId === actorId;
}

export async function requireAuth(): Promise<AuthenticatedUser> {
  const session = await auth();
  const sessionUser = session?.user;

  if (!sessionUser?.id) {
    throw new AppError(
      "UNAUTHORIZED",
      "Для выполнения действия необходимо войти в систему",
      401
    );
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      id: true,
      name: true,
      email: true,
      username: true,
      image: true,
      title: true,
      isDemo: true,
    },
  });

  if (!dbUser) {
    throw new AppError(
      "UNAUTHORIZED",
      "Сессия устарела. Выполните вход повторно",
      401
    );
  }

  return dbUser;
}

function assertRoleSatisfied(
  actualRole: WorkspaceRole,
  required: WorkspaceRole | readonly WorkspaceRole[]
): void {
  const allowed = Array.isArray(required) ? required : [required];
  if (!allowed.includes(actualRole)) {
    throw new AppError(
      "FORBIDDEN",
      "Недостаточно прав для выполнения этого действия",
      403
    );
  }
}

export async function requireWorkspaceRole(
  workspaceId: string,
  required: WorkspaceRole | readonly WorkspaceRole[]
): Promise<WorkspaceAccessContext> {
  const user = await requireAuth();

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId,
        userId: user.id,
      },
    },
    select: {
      id: true,
      role: true,
      workspace: {
        select: {
          id: true,
          name: true,
          slug: true,
          accentColor: true,
          logoText: true,
        },
      },
    },
  });

  if (!membership) {
    throw new AppError("NOT_FOUND", "Рабочее пространство не найдено", 404);
  }

  assertRoleSatisfied(membership.role, required);

  return {
    user,
    workspace: membership.workspace,
    membership: {
      id: membership.id,
      role: membership.role,
    },
  };
}

export async function requireWorkspacePermission(
  workspaceId: string,
  permission: Permission
): Promise<WorkspaceAccessContext> {
  const context = await requireWorkspaceRole(workspaceId, [
    "ADMIN",
    "MANAGER",
    "MEMBER",
    "VIEWER",
  ]);

  if (!hasPermission(context.membership.role, permission)) {
    throw new AppError(
      "FORBIDDEN",
      "Недостаточно прав для выполнения этого действия",
      403
    );
  }

  return context;
}

export async function requireWorkspaceBySlug(
  workspaceSlug: string,
  permission?: Permission
): Promise<WorkspaceAccessContext> {
  const user = await requireAuth();

  const workspace = await prisma.workspace.findUnique({
    where: { slug: workspaceSlug },
    select: {
      id: true,
      name: true,
      slug: true,
      accentColor: true,
      logoText: true,
      members: {
        where: { userId: user.id },
        select: { id: true, role: true },
        take: 1,
      },
    },
  });

  const membership = workspace?.members[0];
  if (!workspace || !membership) {
    throw new AppError("NOT_FOUND", "Рабочее пространство не найдено", 404);
  }

  if (permission && !hasPermission(membership.role, permission)) {
    throw new AppError(
      "FORBIDDEN",
      "Недостаточно прав для выполнения этого действия",
      403
    );
  }

  return {
    user,
    workspace: {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      accentColor: workspace.accentColor,
      logoText: workspace.logoText,
    },
    membership,
  };
}

export async function requireProjectAccess(
  projectId: string,
  permission?: Permission
): Promise<ProjectAccessContext> {
  const user = await requireAuth();

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      workspaceId: true,
      name: true,
      key: true,
      color: true,
      isArchived: true,
      workspace: {
        select: {
          id: true,
          name: true,
          slug: true,
          accentColor: true,
          logoText: true,
          members: {
            where: { userId: user.id },
            select: { id: true, role: true },
            take: 1,
          },
        },
      },
    },
  });

  const membership = project?.workspace.members[0];
  if (!project || !membership) {
    throw new AppError("NOT_FOUND", "Проект не найден", 404);
  }

  if (permission && !hasPermission(membership.role, permission)) {
    throw new AppError(
      "FORBIDDEN",
      "Недостаточно прав для выполнения этого действия",
      403
    );
  }

  return {
    user,
    workspace: {
      id: project.workspace.id,
      name: project.workspace.name,
      slug: project.workspace.slug,
      accentColor: project.workspace.accentColor,
      logoText: project.workspace.logoText,
    },
    membership,
    project: {
      id: project.id,
      workspaceId: project.workspaceId,
      name: project.name,
      key: project.key,
      color: project.color,
      isArchived: project.isArchived,
    },
  };
}

export async function requireProjectAccessBySlug(
  workspaceSlug: string,
  projectKey: string,
  permission?: Permission
): Promise<ProjectAccessContext> {
  const workspaceContext = await requireWorkspaceBySlug(workspaceSlug);

  const project = await prisma.project.findUnique({
    where: {
      workspaceId_key: {
        workspaceId: workspaceContext.workspace.id,
        key: projectKey.toUpperCase(),
      },
    },
    select: {
      id: true,
      workspaceId: true,
      name: true,
      key: true,
      color: true,
      isArchived: true,
    },
  });

  if (!project) {
    throw new AppError("NOT_FOUND", "Проект не найден", 404);
  }

  if (permission && !hasPermission(workspaceContext.membership.role, permission)) {
    throw new AppError(
      "FORBIDDEN",
      "Недостаточно прав для выполнения этого действия",
      403
    );
  }

  return {
    ...workspaceContext,
    project,
  };
}

export async function requireColumnAccess(
  columnId: string,
  permission?: Permission
): Promise<ColumnAccessContext> {
  await requireAuth();

  const column = await prisma.boardColumn.findUnique({
    where: { id: columnId },
    select: {
      id: true,
      projectId: true,
      name: true,
      isDone: true,
      position: true,
    },
  });

  if (!column) {
    throw new AppError("NOT_FOUND", "Колонка не найдена", 404);
  }

  const projectContext = await requireProjectAccess(column.projectId, permission);

  return {
    ...projectContext,
    column,
  };
}

export async function requireTaskAccess(
  taskId: string,
  permission?: Permission
): Promise<TaskAccessContext> {
  await requireAuth();

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      projectId: true,
      columnId: true,
      number: true,
      title: true,
      creatorId: true,
      coverAttachmentId: true,
    },
  });

  if (!task) {
    throw new AppError("NOT_FOUND", "Задача не найдена", 404);
  }

  const projectContext = await requireProjectAccess(task.projectId, permission);

  return {
    ...projectContext,
    task,
  };
}

export async function assertUsersInWorkspace(
  workspaceId: string,
  userIds: readonly string[]
): Promise<void> {
  const uniqueIds = Array.from(new Set(userIds));
  if (uniqueIds.length === 0) {
    return;
  }

  const count = await prisma.workspaceMember.count({
    where: {
      workspaceId,
      userId: { in: uniqueIds },
    },
  });

  if (count !== uniqueIds.length) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Некоторые выбранные исполнители не состоят в этом рабочем пространстве",
      400
    );
  }
}

export async function assertTagsInWorkspace(
  workspaceId: string,
  tagIds: readonly string[]
): Promise<void> {
  const uniqueIds = Array.from(new Set(tagIds));
  if (uniqueIds.length === 0) {
    return;
  }

  const count = await prisma.tag.count({
    where: {
      workspaceId,
      id: { in: uniqueIds },
    },
  });

  if (count !== uniqueIds.length) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Некоторые выбранные теги не принадлежат этому рабочему пространству",
      400
    );
  }
}
