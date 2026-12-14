import bcrypt from "bcryptjs";
import { assertSameOrigin } from "@/lib/csrf";
import {
  AppError,
  handleApiError,
  jsonSuccess,
} from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { assertRateLimit, getClientIp } from "@/lib/rate-limit";
import { generateUniqueUsername } from "@/lib/utils";
import { registerSchema } from "@/lib/validations/auth";
import { createStarterWorkspaceForUser } from "@/lib/workspaces/bootstrap";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const clientIp = getClientIp(request);
    assertRateLimit({
      key: `auth:register:${clientIp}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
      message: "Слишком много попыток регистрации. Повторите через 15 минут",
    });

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

    const parsed = registerSchema.parse(rawBody);

    const existingEmail = await prisma.user.findUnique({
      where: { email: parsed.email },
      select: { id: true },
    });

    if (existingEmail) {
      throw new AppError(
        "CONFLICT",
        "Пользователь с таким адресом электронной почты уже зарегистрирован",
        409
      );
    }

    const passwordHash = await bcrypt.hash(parsed.password, 12);
    const usernameSource = parsed.email.split("@")[0] ?? parsed.name;

    const result = await prisma.$transaction(async (tx) => {
      const username = await generateUniqueUsername(
        usernameSource,
        async (candidate) => {
          const existing = await tx.user.findUnique({
            where: { username: candidate },
            select: { id: true },
          });
          return Boolean(existing);
        }
      );

      const user = await tx.user.create({
        data: {
          name: parsed.name,
          email: parsed.email,
          username,
          passwordHash,
          title: "Руководитель пространства",
          isDemo: false,
        },
        select: {
          id: true,
          name: true,
          email: true,
          username: true,
          title: true,
          image: true,
          isDemo: true,
        },
      });

      const starter = await createStarterWorkspaceForUser(tx, {
        userId: user.id,
        userName: user.name,
        workspaceName: parsed.workspaceName,
      });

      return { user, starter };
    });

    return jsonSuccess(
      {
        user: result.user,
        workspace: {
          id: result.starter.workspaceId,
          slug: result.starter.workspaceSlug,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
