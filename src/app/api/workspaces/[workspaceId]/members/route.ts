import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireWorkspacePermission, ROLE_HIERARCHY } from "@/lib/rbac";
import { addMemberSchema } from "@/lib/validations/workspace";

export async function GET(
  _request: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await context.params;
    await requireWorkspacePermission(workspaceId, "workspace:read");

    const members = await prisma.workspaceMember.findMany({
      where: { workspaceId },
      orderBy: { joinedAt: "asc" },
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

    const sorted = [...members].sort(
      (a, b) => ROLE_HIERARCHY[b.role] - ROLE_HIERARCHY[a.role]
    );

    return jsonSuccess(sorted);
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

    const parsed = addMemberSchema.parse(rawBody);

    const targetUser = await prisma.user.findUnique({
      where: { email: parsed.email },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        image: true,
        title: true,
        isDemo: true,
      },
    });

    if (!targetUser) {
      throw new AppError(
        "NOT_FOUND",
        "Пользователь с таким email не найден. Попросите коллегу сначала зарегистрироваться в TaskFlow.",
        404,
        { email: ["Аккаунт с этим адресом не зарегистрирован"] }
      );
    }

    const existingMember = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId: targetUser.id,
        },
      },
      select: { id: true },
    });

    if (existingMember) {
      throw new AppError(
        "CONFLICT",
        "Этот пользователь уже состоит в рабочем пространстве",
        409
      );
    }

    const createdMember = await prisma.workspaceMember.create({
      data: {
        workspaceId,
        userId: targetUser.id,
        role: parsed.role,
      },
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

    return jsonSuccess(createdMember, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
