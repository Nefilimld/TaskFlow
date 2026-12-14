"use client";

import type { WorkspaceRole } from "@prisma/client";
import { Briefcase, Eye, Loader2, ShieldCheck, UserCheck } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState, type ComponentType } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface DemoRoleOption {
  role: WorkspaceRole;
  label: string;
  person: string;
  hint: string;
  Icon: ComponentType<{ className?: string }>;
}

const DEMO_ROLE_OPTIONS: ReadonlyArray<DemoRoleOption> = [
  {
    role: "ADMIN",
    label: "Администратор",
    person: "Елена Соколова",
    hint: "Полный доступ",
    Icon: ShieldCheck,
  },
  {
    role: "MANAGER",
    label: "Менеджер",
    person: "Дмитрий Волков",
    hint: "Проекты и колонки",
    Icon: Briefcase,
  },
  {
    role: "MEMBER",
    label: "Участник",
    person: "Анна Морозова",
    hint: "Задачи и чек-листы",
    Icon: UserCheck,
  },
  {
    role: "VIEWER",
    label: "Наблюдатель",
    person: "Ольга Кузнецова",
    hint: "Только просмотр",
    Icon: Eye,
  },
];

export function DemoLoginGrid({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const [activeRole, setActiveRole] = useState<WorkspaceRole | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!enabled) {
    return null;
  }

  async function handleDemoLogin(option: DemoRoleOption) {
    setActiveRole(option.role);
    setErrorMessage(null);

    try {
      const result = await signIn("demo", {
        role: option.role,
        redirect: false,
      });

      if (!result || result.error) {
        const message =
          "Не удалось выполнить демо-вход. Убедитесь, что PostgreSQL запущен и выполнен seed базы данных.";
        setErrorMessage(message);
        toast.error(message);
        setActiveRole(null);
        return;
      }

      toast.success(`Вход выполнен: ${option.person} (${option.label})`);
      router.push("/app");
      router.refresh();
    } catch {
      const message = "Сетевая ошибка при попытке демо-входа";
      setErrorMessage(message);
      toast.error(message);
      setActiveRole(null);
    }
  }

  return (
    <section
      aria-labelledby="demo-login-heading"
      className="mt-7 border-t border-[var(--color-border)] pt-6"
    >
      <div className="mb-3">
        <h3
          id="demo-login-heading"
          className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]"
        >
          Демо-вход в 1 клик
        </h3>
        <p className="mt-1 text-xs text-[var(--color-subtle-foreground)]">
          Выберите роль для мгновенного входа в рабочее пространство FlowForge Studio
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-3 rounded-xl border border-[var(--color-priority-critical-border)] bg-[var(--color-priority-critical-bg)] px-3.5 py-2.5 text-xs text-[var(--color-priority-critical-text)]"
        >
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {DEMO_ROLE_OPTIONS.map((option) => {
          const isLoading = activeRole === option.role;
          const Icon = option.Icon;

          return (
            <button
              key={option.role}
              type="button"
              disabled={activeRole !== null}
              onClick={() => void handleDemoLogin(option)}
              className={cn(
                "tactile-press group flex items-start gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3 text-left shadow-[var(--shadow-xs)] transition-colors duration-150 hover:border-[var(--color-accent-border)] hover:bg-[var(--color-accent-soft)]/45 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              )}
            >
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface-2)] text-[var(--color-accent)] transition-colors group-hover:bg-[var(--color-accent-soft)]">
                {isLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Icon className="h-3.5 w-3.5" />
                )}
              </span>

              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-[var(--color-foreground)]">
                  {option.label}
                </span>
                <span className="block truncate text-[11px] text-[var(--color-muted-foreground)]">
                  {option.person}
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-[var(--color-subtle-foreground)]">
                  {option.hint}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
