import { Prisma } from "@prisma/client";
import { generateUniqueWorkspaceSlug, makeLogoText } from "@/lib/utils";

export const DEFAULT_COLUMNS: ReadonlyArray<{
  name: string;
  color: string;
  position: number;
  isDone: boolean;
  wipLimit: number | null;
}> = [
  {
    name: "Бэклог",
    color: "#667085",
    position: 0,
    isDone: false,
    wipLimit: null,
  },
  {
    name: "К выполнению",
    color: "#0284C7",
    position: 1,
    isDone: false,
    wipLimit: null,
  },
  {
    name: "В работе",
    color: "#5B5CE6",
    position: 2,
    isDone: false,
    wipLimit: 5,
  },
  {
    name: "На ревью",
    color: "#DC6803",
    position: 3,
    isDone: false,
    wipLimit: 4,
  },
  {
    name: "Готово",
    color: "#067647",
    position: 4,
    isDone: true,
    wipLimit: null,
  },
];

export async function createStarterWorkspaceForUser(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    userName: string;
    workspaceName?: string;
  }
): Promise<{
  workspaceId: string;
  workspaceSlug: string;
  projectId: string;
  projectKey: string;
}> {
  const firstName = params.userName.trim().split(/\s+/)[0] ?? "Команда";
  const resolvedName =
    params.workspaceName?.trim() || `Пространство — ${firstName}`;

  const slug = await generateUniqueWorkspaceSlug(resolvedName, async (candidate) => {
    const existing = await tx.workspace.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    return Boolean(existing);
  });

  const workspace = await tx.workspace.create({
    data: {
      name: resolvedName,
      slug,
      accentColor: "#5B5CE6",
      logoText: makeLogoText(resolvedName),
      members: {
        create: {
          userId: params.userId,
          role: "ADMIN",
        },
      },
    },
    select: {
      id: true,
      slug: true,
    },
  });

  await tx.user.update({
    where: { id: params.userId },
    data: { defaultWorkspaceId: workspace.id },
  });

  const project = await tx.project.create({
    data: {
      workspaceId: workspace.id,
      name: "Первый проект",
      key: "MAIN",
      description: "Стартовый проект для планирования задач команды",
      color: "#5B5CE6",
      createdById: params.userId,
      columns: {
        create: DEFAULT_COLUMNS.map((column) => ({
          name: column.name,
          color: column.color,
          position: column.position,
          isDone: column.isDone,
          wipLimit: column.wipLimit,
        })),
      },
    },
    select: {
      id: true,
      key: true,
    },
  });

  return {
    workspaceId: workspace.id,
    workspaceSlug: workspace.slug,
    projectId: project.id,
    projectKey: project.key,
  };
}
