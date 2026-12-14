import { getProjectBoardSnapshot } from "@/lib/board/queries";
import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireProjectAccess } from "@/lib/rbac";
import { storageAdapter } from "@/lib/storage/local";
import { updateProjectSchema } from "@/lib/validations/workspace";

export async function GET(
  _request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await context.params;
    const access = await requireProjectAccess(projectId, "workspace:read");
    const snapshot = await getProjectBoardSnapshot(access);
    return jsonSuccess(snapshot);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { projectId } = await context.params;
    await requireProjectAccess(projectId, "project:update");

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

    const parsed = updateProjectSchema.parse(rawBody);

    const updated = await prisma.project.update({
      where: { id: projectId },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.description !== undefined
          ? {
              description:
                parsed.description === "" ? null : parsed.description,
            }
          : {}),
        ...(parsed.color !== undefined ? { color: parsed.color } : {}),
      },
      select: {
        id: true,
        name: true,
        key: true,
        description: true,
        color: true,
      },
    });

    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { projectId } = await context.params;
    await requireProjectAccess(projectId, "project:delete");

    const fileKeys = await prisma.$transaction(async (tx) => {
      const attachments = await tx.attachment.findMany({
        where: {
          task: { projectId },
          storageKey: { not: null },
        },
        select: { storageKey: true },
      });

      await tx.project.delete({ where: { id: projectId } });

      return attachments
        .map((att) => att.storageKey)
        .filter((key): key is string => Boolean(key));
    });

    await Promise.all(fileKeys.map((key) => storageAdapter.delete(key)));

    return jsonSuccess({ deleted: true, projectId });
  } catch (error) {
    return handleApiError(error);
  }
}
