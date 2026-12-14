import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Введите корректный адрес электронной почты"),
  password: z.string().min(1, "Введите пароль"),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Имя должно содержать минимум 2 символа")
    .max(80, "Имя не должно превышать 80 символов"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Введите корректный адрес электронной почты")
    .max(254, "Адрес электронной почты слишком длинный"),
  password: z
    .string()
    .min(8, "Пароль должен содержать минимум 8 символов")
    .max(100, "Пароль не должен превышать 100 символов"),
  workspaceName: z
    .string()
    .trim()
    .max(60, "Название рабочего пространства не должно превышать 60 символов")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
});

export const demoLoginSchema = z.object({
  role: z.enum(["ADMIN", "MANAGER", "MEMBER", "VIEWER"], {
    errorMap: () => ({ message: "Выбрана некорректная роль демо-входа" }),
  }),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type DemoLoginInput = z.infer<typeof demoLoginSchema>;
