import { z } from "zod";
import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";

const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Имя должно содержать минимум 2 символа")
    .max(80, "Имя не должно превышать 80 символов"),
  title: z
    .string()
    .trim()
    .max(80, "Должность не должна превышать 80 символов")
    .nullable()
    .optional(),
});

export async function PATCH(request: Request) {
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

    const parsed = updateProfileSchema.parse(rawBody);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: parsed.name,
        ...(parsed.title !== undefined
          ? { title: parsed.title === "" ? null : parsed.title }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        image: true,
        title: true,
      },
    });

    return jsonSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
