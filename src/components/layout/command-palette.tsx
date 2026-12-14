"use client";

import {
  BarChart3,
  Calendar,
  FolderKanban,
  Kanban,
  Keyboard,
  ListChecks,
  Loader2,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  User,
  Users,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
} from "react";
import type { WorkspaceSearchTaskItem } from "@/app/api/workspaces/[workspaceId]/search/route";
import type { WorkspaceTheme } from "@/components/layout/app-shell";
import { cn } from "@/lib/utils";
import type { WorkspaceShellData } from "@/lib/workspaces/queries";

interface CommandEntry {
  id: string;
  group: "Задачи" | "Быстрые действия" | "Разделы проекта" | "Проекты" | "Пространство";
  label: string;
  subtitle?: string;
  badgeText?: string;
  badgeColor?: string;
  shortcut?: string;
  Icon?: ComponentType<{ className?: string }>;
  keywords: string;
  run: () => void;
}

const GROUP_ORDER: ReadonlyArray<CommandEntry["group"]> = [
  "Задачи",
  "Быстрые действия",
  "Разделы проекта",
  "Проекты",
  "Пространство",
];

export function CommandPalette({
  open,
  onOpenChange,
  shellData,
  theme,
  onToggleTheme,
  onOpenProfile,
  onOpenShortcuts,
  onOpenQuickTask,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shellData: WorkspaceShellData;
  theme: WorkspaceTheme;
  onToggleTheme: () => void;
  onOpenProfile: () => void;
  onOpenShortcuts: () => void;
  onOpenQuickTask: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState("");
  const [tasks, setTasks] = useState<WorkspaceSearchTaskItem[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const activeProjectKey = useMemo(() => {
    const match = pathname.match(/\/projects\/([^/]+)/);
    return match?.[1]?.toUpperCase() ?? shellData.projects[0]?.key ?? null;
  }, [pathname, shellData.projects]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setSelectedIndex(0);
      return;
    }

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    setTasksLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/workspaces/${shellData.currentWorkspace.id}/search?q=${encodeURIComponent(
            query.trim()
          )}`,
          { signal: controller.signal }
        );
        const payload = (await res.json().catch(() => ({}))) as {
          data?: WorkspaceSearchTaskItem[];
        };
        if (res.ok && payload.data) {
          setTasks(payload.data);
        }
      } catch {
        // Игнорируем отмену запроса
      } finally {
        if (!controller.signal.aborted) {
          setTasksLoading(false);
        }
      }
    }, 160);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, query, shellData.currentWorkspace.id]);

  const commands = useMemo<CommandEntry[]>(() => {
    const slug = shellData.currentWorkspace.slug;
    const isViewer = shellData.currentWorkspace.role === "VIEWER";
    const normalized = query.trim().toLowerCase();

    const list: CommandEntry[] = [];

    for (const task of tasks) {
      const code = `${task.projectKey}-${task.number}`;
      list.push({
        id: `task-${task.id}`,
        group: "Задачи",
        label: task.title,
        subtitle: `${task.projectName} · ${task.columnName}`,
        badgeText: code,
        badgeColor: task.columnColor,
        keywords: `${code} ${task.title} ${task.projectName}`,
        run: () => {
          onOpenChange(false);
          router.push(`/w/${slug}/projects/${task.projectKey}/board?task=${code}`);
        },
      });
    }

    const staticEntries: CommandEntry[] = [];

    if (!isViewer && activeProjectKey) {
      staticEntries.push({
        id: "action-new-task",
        group: "Быстрые действия",
        label: "Создать новую задачу",
        subtitle: `Проект ${activeProjectKey}`,
        shortcut: "C",
        Icon: Plus,
        keywords: "создать новая задача добавить таск",
        run: () => {
          onOpenChange(false);
          onOpenQuickTask();
        },
      });
    }

    staticEntries.push(
      {
        id: "action-toggle-theme",
        group: "Быстрые действия",
        label:
          theme === "dark"
            ? "Переключить на светлую тему"
            : "Переключить на тёмную тему",
        subtitle: "Оформление рабочей области",
        Icon: theme === "dark" ? Sun : Moon,
        keywords: "тема светлая тёмная оформление",
        run: () => {
          onToggleTheme();
          onOpenChange(false);
        },
      },
      {
        id: "action-profile",
        group: "Быстрые действия",
        label: "Редактировать профиль",
        subtitle: shellData.currentUser.name,
        Icon: User,
        keywords: "профиль имя должность аккаунт",
        run: () => {
          onOpenChange(false);
          onOpenProfile();
        },
      },
      {
        id: "action-shortcuts",
        group: "Быстрые действия",
        label: "Горячие клавиши",
        subtitle: "Шпаргалка клавиатурной навигации",
        shortcut: "?",
        Icon: Keyboard,
        keywords: "горячие клавиши хоткеи шорткаты справка",
        run: () => {
          onOpenChange(false);
          onOpenShortcuts();
        },
      }
    );

    if (activeProjectKey) {
      staticEntries.push(
        {
          id: "view-board",
          group: "Разделы проекта",
          label: "Kanban-доска",
          subtitle: `Проект ${activeProjectKey}`,
          shortcut: "1",
          Icon: Kanban,
          keywords: "доска канбан колонки",
          run: () => {
            onOpenChange(false);
            router.push(`/w/${slug}/projects/${activeProjectKey}/board`);
          },
        },
        {
          id: "view-list",
          group: "Разделы проекта",
          label: "Список и таблица",
          subtitle: `Проект ${activeProjectKey}`,
          shortcut: "2",
          Icon: ListChecks,
          keywords: "список таблица строки",
          run: () => {
            onOpenChange(false);
            router.push(`/w/${slug}/projects/${activeProjectKey}/list`);
          },
        },
        {
          id: "view-calendar",
          group: "Разделы проекта",
          label: "Календарь дедлайнов",
          subtitle: `Проект ${activeProjectKey}`,
          shortcut: "3",
          Icon: Calendar,
          keywords: "календарь сроки дедлайны",
          run: () => {
            onOpenChange(false);
            router.push(`/w/${slug}/projects/${activeProjectKey}/calendar`);
          },
        },
        {
          id: "view-analytics",
          group: "Разделы проекта",
          label: "Статистика выполнения",
          subtitle: `Проект ${activeProjectKey}`,
          shortcut: "4",
          Icon: BarChart3,
          keywords: "статистика аналитика графики kpi",
          run: () => {
            onOpenChange(false);
            router.push(`/w/${slug}/projects/${activeProjectKey}/analytics`);
          },
        }
      );
    }

    for (const proj of shellData.projects) {
      staticEntries.push({
        id: `project-${proj.id}`,
        group: "Проекты",
        label: proj.name,
        subtitle: `Открыть проект ${proj.key}`,
        badgeText: proj.key,
        badgeColor: proj.color,
        Icon: FolderKanban,
        keywords: `проект ${proj.key} ${proj.name}`,
        run: () => {
          onOpenChange(false);
          router.push(`/w/${slug}/projects/${proj.key}/board`);
        },
      });
    }

    staticEntries.push(
      {
        id: "ws-team",
        group: "Пространство",
        label: "Команда пространства",
        subtitle: shellData.currentWorkspace.name,
        Icon: Users,
        keywords: "команда участники роли rbac",
        run: () => {
          onOpenChange(false);
          router.push(`/w/${slug}/team`);
        },
      },
      {
        id: "ws-settings",
        group: "Пространство",
        label: "Настройки пространства",
        subtitle: "Параметры, проекты и теги",
        Icon: Settings,
        keywords: "настройки параметры теги проекты",
        run: () => {
          onOpenChange(false);
          router.push(`/w/${slug}/settings`);
        },
      }
    );

    for (const entry of staticEntries) {
      if (
        !normalized ||
        entry.label.toLowerCase().includes(normalized) ||
        entry.keywords.toLowerCase().includes(normalized)
      ) {
        list.push(entry);
      }
    }

    return list;
  }, [
    tasks,
    query,
    shellData,
    activeProjectKey,
    theme,
    onOpenChange,
    onOpenQuickTask,
    onToggleTheme,
    onOpenProfile,
    onOpenShortcuts,
    router,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, tasks.length]);

  const safeIndex =
    commands.length > 0 ? Math.min(selectedIndex, commands.length - 1) : 0;

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onOpenChange(false);
      return;
    }

    if (commands.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % commands.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + commands.length) % commands.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      commands[safeIndex]?.run();
    }
  }

  if (!open) {
    return null;
  }

  let cursor = 0;

  return (
    <div
      data-surface="workspace"
      data-workspace-theme={theme}
      role="dialog"
      aria-modal="true"
      aria-label="Палитра команд"
      onKeyDown={handleKeyDown}
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
    >
      {/* Фон без анимации (мгновенное открытие для частых действий) */}
      <div
        onClick={() => onOpenChange(false)}
        className="fixed inset-0 bg-[var(--color-backdrop)] backdrop-blur-sm"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--color-border-strong)] bg-[var(--color-surface-1)] shadow-[var(--shadow-panel)]">
        {/* Поисковая строка */}
        <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--color-accent)]" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск задачи по названию, ключу (TF-12) или команде..."
            aria-label="Поиск в палитре команд"
            className="w-full bg-transparent text-sm text-[var(--color-foreground)] placeholder:text-[var(--color-subtle-foreground)] focus:outline-none"
          />
          {tasksLoading && (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--color-muted-foreground)]" />
          )}
          <kbd className="hidden rounded-md border border-[var(--color-border)] bg-[var(--color-column)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--color-muted-foreground)] sm:inline-block">
            Esc
          </kbd>
        </div>

        {/* Результаты */}
        <div className="max-h-[380px] overflow-y-auto p-2">
          {commands.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-[var(--color-muted-foreground)]">
              По запросу «{query}» ничего не найдено
            </div>
          ) : (
            GROUP_ORDER.map((groupName) => {
              const groupItems = commands.filter(
                (item) => item.group === groupName
              );
              if (groupItems.length === 0) return null;

              return (
                <div key={groupName} className="mb-2 last:mb-0">
                  <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-subtle-foreground)]">
                    {groupName}
                  </p>
                  <div className="space-y-0.5">
                    {groupItems.map((item) => {
                      const itemIdx = cursor;
                      cursor += 1;
                      const isActive = itemIdx === safeIndex;
                      const Icon = item.Icon;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setSelectedIndex(itemIdx)}
                          onClick={() => item.run()}
                          className={cn(
                            "flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-xs transition-colors",
                            isActive
                              ? "bg-[var(--color-accent-soft)] text-[var(--color-foreground)]"
                              : "text-[var(--color-secondary-foreground)] hover:bg-[var(--color-surface-2)]"
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {item.badgeText ? (
                              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-column)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--color-muted-foreground)] tabular-nums">
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{
                                    backgroundColor:
                                      item.badgeColor ?? "#5FA6F9",
                                  }}
                                />
                                {item.badgeText}
                              </span>
                            ) : (
                              Icon && (
                                <Icon className="h-4 w-4 shrink-0 text-[var(--color-accent)]" />
                              )
                            )}

                            <div className="min-w-0">
                              <p className="truncate font-medium text-[var(--color-foreground)]">
                                {item.label}
                              </p>
                              {item.subtitle && (
                                <p className="truncate text-[11px] text-[var(--color-muted-foreground)]">
                                  {item.subtitle}
                                </p>
                              )}
                            </div>
                          </div>

                          {item.shortcut && (
                            <kbd className="shrink-0 rounded-md border border-[var(--color-border)] bg-[var(--color-column)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--color-muted-foreground)]">
                              {item.shortcut}
                            </kbd>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Подвал подсказок */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] bg-[var(--color-column)] px-4 py-2 text-[11px] text-[var(--color-muted-foreground)]">
          <span>Стрелки ↑↓ для выбора · Enter для перехода</span>
          <span className="font-mono text-[10px]">Ctrl+K / ⌘K</span>
        </div>
      </div>
    </div>
  );
}
