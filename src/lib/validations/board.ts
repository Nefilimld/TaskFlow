import { z } from "zod";

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const SAFE_COVER_URL_REGEX =
  /^(\/covers\/[a-z0-9-]+\.(png|webp|jpg)|\/api\/attachments\/[a-zA-Z0-9_-]+\/download\?inline=1)$/;

export const createColumnSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Введите название колонки")
    .max(60, "Название колонки не должно превышать 60 символов"),
  color: z
    .string()
    .trim()
    .regex(HEX_COLOR_REGEX, "Некорректный формат цвета")
    .default("#5FA6F9"),
  isDone: z.boolean().default(false),
  wipLimit: z
    .number()
    .int("Лимит задач должен быть целым числом")
    .min(1, "Минимальный лимит — 1 задача")
    .max(99, "Максимальный лимит — 99 задач")
    .nullable()
    .optional(),
});

export const updateColumnSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Название колонки не может быть пустым")
    .max(60, "Название колонки не должно превышать 60 символов")
    .optional(),
  color: z
    .string()
    .trim()
    .regex(HEX_COLOR_REGEX, "Некорректный формат цвета")
    .optional(),
  isDone: z.boolean().optional(),
  wipLimit: z
    .number()
    .int("Лимит задач должен быть целым числом")
    .min(1, "Минимальный лимит — 1 задача")
    .max(99, "Максимальный лимит — 99 задач")
    .nullable()
    .optional(),
});

export const deleteColumnSchema = z.object({
  moveTasksToColumnId: z.string().trim().min(1).nullable().optional(),
});

export const reorderColumnsSchema = z.object({
  projectId: z.string().trim().min(1, "Укажите проект"),
  orderedColumnIds: z
    .array(z.string().trim().min(1))
    .min(1, "Список колонок не может быть пустым"),
});

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Заголовок задачи должен содержать минимум 2 символа")
    .max(160, "Заголовок не должен превышать 160 символов"),
  columnId: z.string().trim().min(1, "Выберите колонку для задачи"),
  priority: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
  description: z
    .string()
    .trim()
    .max(10000, "Описание слишком длинное")
    .nullable()
    .optional(),
  dueDate: z.string().trim().min(1).nullable().optional(),
  assigneeIds: z.array(z.string().trim().min(1)).max(20).optional(),
  tagIds: z.array(z.string().trim().min(1)).max(20).optional(),
});

export const updateTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Заголовок задачи должен содержать минимум 2 символа")
    .max(160, "Заголовок не должен превышать 160 символов")
    .optional(),
  description: z
    .string()
    .max(10000, "Описание не должно превышать 10000 символов")
    .nullable()
    .optional(),
  priority: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW"]).optional(),
  columnId: z.string().trim().min(1).optional(),
  dueDate: z.string().trim().min(1).nullable().optional(),
  assigneeIds: z.array(z.string().trim().min(1)).max(20).optional(),
  tagIds: z.array(z.string().trim().min(1)).max(20).optional(),
  coverUrl: z
    .string()
    .trim()
    .regex(SAFE_COVER_URL_REGEX, "Недопустимый источник обложки")
    .nullable()
    .optional(),
  coverAttachmentId: z.string().trim().min(1).nullable().optional(),
});

export const reorderTaskSchema = z.object({
  taskId: z.string().trim().min(1, "Укажите задачу"),
  targetColumnId: z.string().trim().min(1, "Укажите целевую колонку"),
  targetIndex: z.number().int().min(0, "Индекс позиции не может быть отрицательным"),
});

export const createSubtaskSchema = z.union([
  z.object({
    title: z
      .string()
      .trim()
      .min(1, "Введите название подзадачи")
      .max(200, "Название подзадачи не должно превышать 200 символов"),
  }),
  z.object({
    items: z
      .array(
        z
          .string()
          .trim()
          .min(1, "Название подзадачи не может быть пустым")
          .max(200, "Название подзадачи не должно превышать 200 символов")
      )
      .min(1, "Добавьте минимум одну подзадачу")
      .max(20, "Максимум 20 подзадач за один запрос"),
  }),
]);

export const updateSubtaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Название подзадачи не может быть пустым")
    .max(200, "Название подзадачи не должно превышать 200 символов")
    .optional(),
  isCompleted: z.boolean().optional(),
});

export const reorderSubtasksSchema = z.object({
  orderedSubtaskIds: z
    .array(z.string().trim().min(1))
    .min(1, "Список подзадач не может быть пустым"),
});

export const createCommentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Введите текст комментария")
    .max(4000, "Комментарий не должен превышать 4000 символов"),
  mentionedUserIds: z.array(z.string().trim().min(1)).max(20).optional(),
});

export const updateCommentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Текст комментария не может быть пустым")
    .max(4000, "Комментарий не должен превышать 4000 символов"),
});

export const createLinkAttachmentSchema = z.object({
  type: z.literal("LINK"),
  url: z
    .string()
    .trim()
    .min(1, "Введите адрес ссылки")
    .max(2048, "Ссылка слишком длинная"),
  name: z
    .string()
    .trim()
    .max(160, "Название ссылки не должно превышать 160 символов")
    .optional(),
});

export const toggleCoverSchema = z.object({
  active: z.boolean().optional(),
});

export const createTagSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Введите название тега")
    .max(32, "Название тега не должно превышать 32 символов"),
  color: z
    .string()
    .trim()
    .regex(HEX_COLOR_REGEX, "Некорректный формат цвета")
    .default("#5FA6F9"),
});
