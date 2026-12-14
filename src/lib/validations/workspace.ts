import { z } from "zod";

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Название пространства должно содержать минимум 2 символа")
    .max(60, "Название пространства не должно превышать 60 символов"),
  accentColor: z
    .string()
    .trim()
    .regex(HEX_COLOR_REGEX, "Некорректный формат цвета")
    .default("#2563EB"),
});

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Название проекта должно содержать минимум 2 символа")
    .max(80, "Название проекта не должно превышать 80 символов"),
  key: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9]{2,8}$/,
      "Ключ проекта должен содержать 2–8 латинских букв или цифр"
    ),
  description: z
    .string()
    .trim()
    .max(400, "Описание не должно превышать 400 символов")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  color: z
    .string()
    .trim()
    .regex(HEX_COLOR_REGEX, "Некорректный формат цвета")
    .default("#5FA6F9"),
});

export const addMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Введите корректный адрес электронной почты"),
  role: z.enum(["ADMIN", "MANAGER", "MEMBER", "VIEWER"]).default("MEMBER"),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(["ADMIN", "MANAGER", "MEMBER", "VIEWER"], {
    errorMap: () => ({ message: "Выберите корректную роль участника" }),
  }),
});

export const quickCreateTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Заголовок задачи должен содержать минимум 2 символа")
    .max(160, "Заголовок не должен превышать 160 символов"),
  columnId: z.string().trim().min(1, "Выберите колонку для задачи"),
  priority: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
});

export const updateWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Название пространства должно содержать минимум 2 символа")
    .max(60, "Название пространства не должно превышать 60 символов")
    .optional(),
  accentColor: z
    .string()
    .trim()
    .regex(HEX_COLOR_REGEX, "Некорректный формат цвета")
    .optional(),
});

export const updateProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Название проекта должно содержать минимум 2 символа")
    .max(80, "Название проекта не должно превышать 80 символов")
    .optional(),
  description: z
    .string()
    .trim()
    .max(400, "Описание не должно превышать 400 символов")
    .nullable()
    .optional(),
  color: z
    .string()
    .trim()
    .regex(HEX_COLOR_REGEX, "Некорректный формат цвета")
    .optional(),
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type AddMemberInput = z.infer<typeof addMemberSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
export type QuickCreateTaskInput = z.infer<typeof quickCreateTaskSchema>;
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
