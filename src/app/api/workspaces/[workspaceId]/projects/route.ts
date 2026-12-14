import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireWorkspacePermission } from "@/lib/rbac";
import { createProjectSchema } from "@/lib/validations/workspace";
import { DEFAULT_COLUMNS } from "@/lib/workspaces/bootstrap";

export async function GET(
  _request: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await context.params;
    await requireWorkspacePermission(workspaceId, "workspace:read");

    const projects = await prisma.project.findMany({
      where: { workspaceId, isArchived: false },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        key: true,
        description: true,
        color: true,
        createdAt: true,
        _count: {
          select: {
            tasks: true,
          },
        },
        tasks: {
          where: { column: { isDone: false } },
          select: { id: true },
        },
      },
    });

    const data = projects.map((project) => ({
      id: project.id,
      name: project.name,
      key: project.key,
      description: project.description,
      color: project.color,
      createdAt: project.createdAt,
      totalTasksCount: project._count.tasks,
      activeTasksCount: project.tasks.length,
    }));

    return jsonSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspacePermission(
      workspaceId,
      "project:create"
    );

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

    const parsed = createProjectSchema.parse(rawBody);

    const existing = await prisma.project.findUnique({
      where: {
        workspaceId_key: {
          workspaceId,
          key: parsed.key,
        },
      },
      select: { id: true },
    });

    if (existing) {
      throw new AppError(
        "CONFLICT",
        `Проект с ключом «${parsed.key}» уже существует в этом пространстве`,
        409,
        { key: ["Выберите другой уникальный ключ проекта"] }
      );
    }

    const project = await prisma.project.create({
      data: {
        workspaceId,
        name: parsed.name,
        key: parsed.key,
        description: parsed.description ?? null,
        color: parsed.color,
        createdById: access.user.id,
        columns: {
          create: DEFAULT_COLUMNS.map((col) => ({
            name: col.name,
            color: col.color,
            position: col.position,
            isDone: col.isDone,
            wipLimit: col.wipLimit,
          })),
        },
      },
      select: {
        id: true,
        name: true,
        key: true,
        color: true,
      },
    });

    return jsonSuccess(project, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
