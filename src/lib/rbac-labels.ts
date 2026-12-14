import type { WorkspaceRole } from "@prisma/client";

export const ROLE_LABELS_RU: Record<WorkspaceRole, string> = {
  ADMIN: "Администратор",
  MANAGER: "Менеджер",
  MEMBER: "Участник",
  VIEWER: "Наблюдатель",
};

export const ROLE_DESCRIPTIONS_RU: Record<WorkspaceRole, string> = {
  ADMIN: "Полный доступ",
  MANAGER: "Проекты и колонки",
  MEMBER: "Задачи и чек-листы",
  VIEWER: "Только просмотр",
};
