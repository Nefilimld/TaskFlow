import type { WorkspaceRole } from "@prisma/client";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface MatrixRow {
  capability: string;
  values: Record<WorkspaceRole, string | boolean>;
}

const MATRIX_ROWS: ReadonlyArray<MatrixRow> = [
  {
    capability: "Просмотр досок, списка, календаря и аналитики",
    values: { ADMIN: true, MANAGER: true, MEMBER: true, VIEWER: true },
  },
  {
    capability: "Управление пространством и ролями участников",
    values: { ADMIN: true, MANAGER: false, MEMBER: false, VIEWER: false },
  },
  {
    capability: "Создание проектов и управление колонками доски",
    values: { ADMIN: true, MANAGER: true, MEMBER: false, VIEWER: false },
  },
  {
    capability: "Создание, редактирование и перенос задач",
    values: { ADMIN: true, MANAGER: true, MEMBER: true, VIEWER: false },
  },
  {
    capability: "Назначение исполнителей на задачу",
    values: {
      ADMIN: true,
      MANAGER: true,
      MEMBER: "Только себя",
      VIEWER: false,
    },
  },
  {
    capability: "Удаление задач и проектов",
    values: { ADMIN: true, MANAGER: false, MEMBER: false, VIEWER: false },
  },
  {
    capability: "Подзадачи, AI-декомпозиция, комментарии и файлы",
    values: { ADMIN: true, MANAGER: true, MEMBER: true, VIEWER: false },
  },
  {
    capability: "Модерация чужих комментариев и вложений",
    values: {
      ADMIN: true,
      MANAGER: true,
      MEMBER: "Только свои",
      VIEWER: false,
    },
  },
];

const COLUMNS: ReadonlyArray<{ role: WorkspaceRole; title: string }> = [
  { role: "ADMIN", title: "Администратор" },
  { role: "MANAGER", title: "Менеджер" },
  { role: "MEMBER", title: "Участник" },
  { role: "VIEWER", title: "Наблюдатель" },
];

export function RbacMatrix({
  currentRole,
}: {
  currentRole: WorkspaceRole;
}) {
  return (
    <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] overflow-hidden">
      <div className="border-b border-[var(--color-border)] px-5 py-4">
        <h2 className="text-base font-semibold text-[var(--color-foreground)]">
          Матрица прав доступа (RBAC)
        </h2>
        <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
          Все ограничения проверяются не только в интерфейсе, но и на сервере
          в каждом API-запросе
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-column)] text-[var(--color-muted-foreground)]">
              <th className="px-5 py-3 font-semibold">Действие</th>
              {COLUMNS.map((col) => (
                <th
                  key={col.role}
                  className={cn(
                    "px-4 py-3 text-center font-semibold",
                    col.role === currentRole &&
                      "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                  )}
                >
                  {col.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {MATRIX_ROWS.map((row) => (
              <tr key={row.capability}>
                <td className="px-5 py-3 text-[var(--color-secondary-foreground)]">
                  {row.capability}
                </td>
                {COLUMNS.map((col) => {
                  const val = row.values[col.role];
                  return (
                    <td
                      key={col.role}
                      className={cn(
                        "px-4 py-3 text-center",
                        col.role === currentRole &&
                          "bg-[var(--color-accent-soft)]/45"
                      )}
                    >
                      {val === true ? (
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-priority-low-bg)] text-[var(--color-priority-low-text)]">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      ) : val === false ? (
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-surface-2)] text-[var(--color-subtle-foreground)]">
                          <Minus className="h-3.5 w-3.5" />
                        </span>
                      ) : (
                        <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-2)] px-2 py-0.5 text-[11px] text-[var(--color-secondary-foreground)]">
                          {val}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
