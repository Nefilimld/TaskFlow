import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireWorkspacePermission } from "@/lib/rbac";
import {
  getClientMutationId,
  publishWorkspaceTagsChanged,
} from "@/lib/realtime";
import { createTagSchema } from "@/lib/validations/board";

export async function GET(
  _request: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await context.params;
    await requireWorkspacePermission(workspaceId, "workspace:read");

    const tags = await prisma.tag.findMany({
      where: { workspaceId },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        color: true,
      },
    });

    return jsonSuccess(tags);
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
    const access = await requireWorkspacePermission(workspaceId, "tag:create");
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

    const parsed = createTagSchema.parse(rawBody);

    const existing = await prisma.tag.findFirst({
      where: {
        workspaceId,
        name: { equals: parsed.name, mode: "insensitive" },
      },
      select: { id: true },
    });

    if (existing) {
      throw new AppError(
        "CONFLICT",
        `Тег «${parsed.name}» уже существует в этом пространстве`,
        409
      );
    }

    const tag = await prisma.tag.create({
      data: {
        workspaceId,
        name: parsed.name,
        color: parsed.color,
      },
      select: {
        id: true,
        name: true,
        color: true,
      },
    });

    await publishWorkspaceTagsChanged(
      workspaceId,
      access.user.id,
      mutationId
    );

    return jsonSuccess(tag, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
