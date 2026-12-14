import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";
import { createWorkspaceSchema } from "@/lib/validations/workspace";
import { createStarterWorkspaceForUser } from "@/lib/workspaces/bootstrap";

export async function GET() {
  try {
    const user = await requireAuth();

    const memberships = await prisma.workspaceMember.findMany({
      where: { userId: user.id },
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
            projects: {
              where: { isArchived: false },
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
            },
          },
        },
      },
    });

    const data = memberships.map((item) => ({
      id: item.workspace.id,
      name: item.workspace.name,
      slug: item.workspace.slug,
      accentColor: item.workspace.accentColor,
      logoText: item.workspace.logoText,
      role: item.role,
      projects: item.workspace.projects.map((project) => ({
        id: project.id,
        name: project.name,
        key: project.key,
        color: project.color,
        activeTasksCount: project._count.tasks,
      })),
    }));

    return jsonSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuth();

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

    const parsed = createWorkspaceSchema.parse(rawBody);

    const created = await prisma.$transaction(async (tx) => {
      const starter = await createStarterWorkspaceForUser(tx, {
        userId: user.id,
        userName: user.name,
        workspaceName: parsed.name,
      });

      await tx.workspace.update({
        where: { id: starter.workspaceId },
        data: { accentColor: parsed.accentColor },
      });

      return starter;
    });

    return jsonSuccess(
      {
        id: created.workspaceId,
        slug: created.workspaceSlug,
        firstProjectKey: created.projectKey,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
