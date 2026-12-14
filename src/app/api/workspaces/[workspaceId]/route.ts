import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireWorkspacePermission } from "@/lib/rbac";
import { storageAdapter } from "@/lib/storage/local";
import { makeLogoText } from "@/lib/utils";
import { updateWorkspaceSchema } from "@/lib/validations/workspace";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { workspaceId } = await context.params;
    await requireWorkspacePermission(workspaceId, "workspace:update");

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

    const parsed = updateWorkspaceSchema.parse(rawBody);

    const updated = await prisma.workspace.update({
      where: { id: workspaceId },
      data: {
        ...(parsed.name !== undefined
          ? { name: parsed.name, logoText: makeLogoText(parsed.name) }
          : {}),
        ...(parsed.accentColor !== undefined
          ? { accentColor: parsed.accentColor }
          : {}),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        accentColor: true,
        logoText: true,
      },
    });

    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspacePermission(
      workspaceId,
      "workspace:delete"
    );

    const otherMemberships = await prisma.workspaceMember.count({
      where: {
        userId: access.user.id,
        workspaceId: { not: workspaceId },
      },
    });

    if (otherMemberships === 0) {
      throw new AppError(
        "CONFLICT",
        "Нельзя удалить единственное рабочее пространство. Сначала создайте другое пространство.",
        409
      );
    }

    const fileKeys = await prisma.$transaction(async (tx) => {
      const attachments = await tx.attachment.findMany({
        where: {
          task: { project: { workspaceId } },
          storageKey: { not: null },
        },
        select: { storageKey: true },
      });

      await tx.user.updateMany({
        where: { defaultWorkspaceId: workspaceId },
        data: { defaultWorkspaceId: null },
      });

      await tx.workspace.delete({ where: { id: workspaceId } });

      return attachments
        .map((att) => att.storageKey)
        .filter((key): key is string => Boolean(key));
    });

    await Promise.all(fileKeys.map((key) => storageAdapter.delete(key)));

    return jsonSuccess({ deleted: true, workspaceId });
  } catch (error) {
    return handleApiError(error);
  }
}
