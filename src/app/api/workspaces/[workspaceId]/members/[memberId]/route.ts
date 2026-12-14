import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireWorkspacePermission } from "@/lib/rbac";
import { updateMemberRoleSchema } from "@/lib/validations/workspace";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ workspaceId: string; memberId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { workspaceId, memberId } = await context.params;
    await requireWorkspacePermission(workspaceId, "member:manage");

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

    const parsed = updateMemberRoleSchema.parse(rawBody);

    const updated = await prisma.$transaction(async (tx) => {
      const target = await tx.workspaceMember.findUnique({
        where: { id: memberId },
        select: {
          id: true,
          workspaceId: true,
          role: true,
        },
      });

      if (!target || target.workspaceId !== workspaceId) {
        throw new AppError("NOT_FOUND", "Участник не найден", 404);
      }

      if (target.role === "ADMIN" && parsed.role !== "ADMIN") {
        const adminCount = await tx.workspaceMember.count({
          where: {
            workspaceId,
            role: "ADMIN",
          },
        });

        if (adminCount <= 1) {
          throw new AppError(
            "CONFLICT",
            "В рабочем пространстве должен оставаться минимум один администратор",
            409
          );
        }
      }

      return tx.workspaceMember.update({
        where: { id: memberId },
        data: { role: parsed.role },
        select: {
          id: true,
          role: true,
          joinedAt: true,
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              email: true,
              image: true,
              title: true,
              isDemo: true,
            },
          },
        },
      });
    });

    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ workspaceId: string; memberId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { workspaceId, memberId } = await context.params;
    await requireWorkspacePermission(workspaceId, "member:manage");

    await prisma.$transaction(async (tx) => {
      const target = await tx.workspaceMember.findUnique({
        where: { id: memberId },
        select: {
          id: true,
          workspaceId: true,
          role: true,
        },
      });

      if (!target || target.workspaceId !== workspaceId) {
        throw new AppError("NOT_FOUND", "Участник не найден", 404);
      }

      if (target.role === "ADMIN") {
        const adminCount = await tx.workspaceMember.count({
          where: {
            workspaceId,
            role: "ADMIN",
          },
        });

        if (adminCount <= 1) {
          throw new AppError(
            "CONFLICT",
            "Нельзя удалить единственного администратора рабочего пространства",
            409
          );
        }
      }

      await tx.workspaceMember.delete({
        where: { id: memberId },
      });
    });

    return jsonSuccess({ deleted: true, memberId });
  } catch (error) {
    return handleApiError(error);
  }
}
