import type { WorkspaceRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface ShellProjectItem {
  id: string;
  name: string;
  key: string;
  color: string;
  activeTasksCount: number;
}

export interface ShellWorkspaceItem {
  id: string;
  name: string;
  slug: string;
  accentColor: string;
  logoText: string;
  role: WorkspaceRole;
}

export interface ShellMemberItem {
  id: string;
  role: WorkspaceRole;
  user: {
    id: string;
    name: string;
    username: string;
    image: string | null;
    title: string | null;
  };
}

export interface WorkspaceShellData {
  currentWorkspace: ShellWorkspaceItem;
  workspaces: ShellWorkspaceItem[];
  projects: ShellProjectItem[];
  members: ShellMemberItem[];
  unreadNotificationsCount: number;
  currentUser: {
    id: string;
    name: string;
    email: string;
    username: string;
    image: string | null;
    title: string | null;
  };
}

export async function getWorkspaceShellData(
  workspaceSlug: string,
  userId: string
): Promise<WorkspaceShellData | null> {
  const [user, memberships, unreadCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        image: true,
        title: true,
      },
    }),
    prisma.workspaceMember.findMany({
      where: { userId },
      orderBy: { joinedAt: "asc" },
      select: {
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
    }),
    prisma.notification.count({
      where: { userId, isRead: false },
    }),
  ]);

  if (!user) {
    return null;
  }

  const workspaces: ShellWorkspaceItem[] = memberships.map((item) => ({
    id: item.workspace.id,
    name: item.workspace.name,
    slug: item.workspace.slug,
    accentColor: item.workspace.accentColor,
    logoText: item.workspace.logoText,
    role: item.role,
  }));

  const currentWorkspace = workspaces.find((w) => w.slug === workspaceSlug);
  if (!currentWorkspace) {
    return null;
  }

  const [projectsRaw, membersRaw] = await Promise.all([
    prisma.project.findMany({
      where: { workspaceId: currentWorkspace.id, isArchived: false },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        key: true,
        color: true,
        _count: {
          select: {
            tasks: {
              where: { column: { isDone: false } },
            },
          },
        },
      },
    }),
    prisma.workspaceMember.findMany({
      where: { workspaceId: currentWorkspace.id },
      orderBy: { joinedAt: "asc" },
      select: {
        id: true,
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
  ]);

  return {
    currentWorkspace,
    workspaces,
    projects: projectsRaw.map((project) => ({
      id: project.id,
      name: project.name,
      key: project.key,
      color: project.color,
      activeTasksCount: project._count.tasks,
    })),
    members: membersRaw,
    unreadNotificationsCount: unreadCount,
    currentUser: user,
  };
}
