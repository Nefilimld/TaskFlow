import { z } from "zod";
import { generateSubtaskSuggestions } from "@/lib/ai/subtask-generator";
import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { assertRateLimit } from "@/lib/rate-limit";
import { requireTaskAccess } from "@/lib/rbac";

const aiSubtaskRequestSchema = z.object({
  taskId: z.string().min(1, "Не указан идентификатор задачи"),
  title: z
    .string()
    .trim()
    .min(2, "Заголовок слишком короткий для декомпозиции")
    .max(200)
    .optional(),
  description: z.string().max(10000).nullable().optional(),
  projectContext: z.string().max(300).optional(),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = aiSubtaskRequestSchema.safeParse(body);

    if (!parsed.success) {
      const details: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "body";
        details[key] = [...(details[key] ?? []), issue.message];
      }
      throw new AppError(
        "VALIDATION_ERROR",
        "Проверьте параметры запроса для AI-декомпозиции",
        400,
        details
      );
    }

    const { taskId, title, description, projectContext } = parsed.data;
    const access = await requireTaskAccess(taskId, "ai:decompose");

    assertRateLimit({
      key: `ai-subtasks:${access.user.id}`,
      limit: 20,
      windowMs: 60_000,
      message:
        "Слишком много запросов к AI-помощнику. Подождите минуту и попробуйте снова.",
    });

    const taskRecord = await prisma.task.findUnique({
      where: { id: taskId },
      select: {
        title: true,
        description: true,
        priority: true,
        column: { select: { name: true } },
        project: { select: { name: true } },
        subtasks: {
          orderBy: { position: "asc" },
          select: { title: true },
        },
      },
    });

    if (!taskRecord) {
      throw new AppError("NOT_FOUND", "Задача не найдена", 404);
    }

    const effectiveTitle = title ?? taskRecord.title;
    const effectiveDescription =
      description !== undefined ? description : taskRecord.description;

    const result = await generateSubtaskSuggestions({
      taskTitle: effectiveTitle,
      taskDescription: effectiveDescription,
      projectName: projectContext ?? taskRecord.project.name,
      columnName: taskRecord.column.name,
      priority: taskRecord.priority,
      existingSubtasks: taskRecord.subtasks.map((s) => s.title),
    });

    return jsonSuccess({
      suggestions: result.suggestions,
      source: result.source,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
