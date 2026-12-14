"use client";

import {
  BarChart3,
  Calendar,
  Eye,
  Kanban,
  Keyboard,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
  User,
  Users,
} from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  FOCUS_HEADER_SEARCH_EVENT,
  OPEN_QUICK_TASK_EVENT,
  type WorkspaceTheme,
} from "@/components/layout/app-shell";
import { AnimatedBackground } from "@/components/motion-primitives/animated-background";
import { NotificationsPopover } from "@/components/layout/notifications-popover";
import {
  QuickTaskDialog,
  type QuickTaskColumnOption,
} from "@/components/layout/quick-task-dialog";
import { AvatarStack } from "@/components/ui/avatar-stack";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BOARD_FILTERS_SYNC_EVENT } from "@/hooks/use-board-filters";
import type { RealtimeStatus } from "@/hooks/use-project-realtime";
import { extractFilterQueryString } from "@/lib/board/filters";
import { ROLE_LABELS_RU } from "@/lib/rbac-labels";
import { cn, getInitials } from "@/lib/utils";
import type { WorkspaceShellData } from "@/lib/workspaces/queries";

export function ProjectHeader({
  shellData,
  onOpenMobileMenu,
  project,
  columns = [],
  realtimeStatus = "idle",
  theme = "dark",
  onToggleTheme,
  onOpenCommandPalette,
  onOpenProfile,
  onOpenShortcuts,
}: {
  shellData: WorkspaceShellData;
  onOpenMobileMenu: () => void;
  project?: {
    id: string;
    name: string;
    key: string;
    color: string;
  };
  columns?: ReadonlyArray<QuickTaskColumnOption>;
  realtimeStatus?: RealtimeStatus;
  theme?: WorkspaceTheme;
  onToggleTheme?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenProfile?: () => void;
  onOpenShortcuts?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchKey = searchParams.toString();
  const [rawQueryString, setRawQueryString] = useState(searchKey);
  const currentParams = new URLSearchParams(rawQueryString);
  const urlQ = currentParams.get("q") ?? "";
  const [searchValue, setSearchValue] = useState(urlQ);
  const [quickTaskOpen, setQuickTaskOpen] = useState(false);

  useEffect(() => {
    setRawQueryString(searchKey);
  }, [searchKey]);

  useEffect(() => {
    const handleSync = () => {
      if (typeof window !== "undefined") {
        setRawQueryString(window.location.search.replace(/^\?/, ""));
      }
    };

    window.addEventListener(BOARD_FILTERS_SYNC_EVENT, handleSync);
    window.addEventListener("popstate", handleSync);
    return () => {
      window.removeEventListener(BOARD_FILTERS_SYNC_EVENT, handleSync);
      window.removeEventListener("popstate", handleSync);
    };
  }, []);

  useEffect(() => {
    setSearchValue(urlQ);
  }, [urlQ]);

  const isViewer = shellData.currentWorkspace.role === "VIEWER";
  const canCreateTask = !isViewer && Boolean(project) && columns.length > 0;

  useEffect(() => {
    const handleFocusSearch = () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    };
    const handleOpenQuickTask = () => {
      if (canCreateTask) {
        setQuickTaskOpen(true);
      }
    };

    window.addEventListener(FOCUS_HEADER_SEARCH_EVENT, handleFocusSearch);
    window.addEventListener(OPEN_QUICK_TASK_EVENT, handleOpenQuickTask);
    return () => {
      window.removeEventListener(FOCUS_HEADER_SEARCH_EVENT, handleFocusSearch);
      window.removeEventListener(OPEN_QUICK_TASK_EVENT, handleOpenQuickTask);
    };
  }, [canCreateTask]);

  const activeView = pathname.endsWith("/list")
    ? "list"
    : pathname.endsWith("/calendar")
      ? "calendar"
      : pathname.endsWith("/analytics")
        ? "analytics"
        : "board";

  function applyQueryToUrl(nextQ: string) {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const trimmed = nextQ.trim();
    if (trimmed) {
      params.set("q", trimmed);
    } else {
      params.delete("q");
    }
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      query ? `${pathname}?${query}` : pathname
    );
    setRawQueryString(query);
    window.dispatchEvent(new CustomEvent(BOARD_FILTERS_SYNC_EVENT));
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = searchValue.trim();

    if (project && pathname.endsWith("/analytics")) {
      const params = new URLSearchParams(
        typeof window !== "undefined" ? window.location.search : rawQueryString
      );
      if (trimmed) {
        params.set("q", trimmed);
      } else {
        params.delete("q");
      }
      const query = params.toString();
      router.push(
        `/w/${shellData.currentWorkspace.slug}/projects/${project.key}/board${query ? `?${query}` : ""}`
      );
      return;
    }

    if (!project && shellData.projects[0] && trimmed.length > 0) {
      const params = new URLSearchParams();
      params.set("q", trimmed);
      router.push(
        `/w/${shellData.currentWorkspace.slug}/projects/${shellData.projects[0].key}/board?${params.toString()}`
      );
      return;
    }

    applyQueryToUrl(searchValue);
  }

  const avatarPeople = shellData.members.map((member) => ({
    id: member.user.id,
    name: member.user.name,
    image: member.user.image,
    subtitle: `${ROLE_LABELS_RU[member.role]}${member.user.title ? ` • ${member.user.title}` : ""}`,
  }));

  const filterQuery = extractFilterQueryString(currentParams);
  const withFilters = (baseHref: string) =>
    filterQuery ? `${baseHref}?${filterQuery}` : baseHref;

  const projectViews = project
    ? [
        {
          id: "board",
          label: "Доска",
          href: withFilters(
            `/w/${shellData.currentWorkspace.slug}/projects/${project.key}/board`
          ),
          Icon: Kanban,
        },
        {
          id: "list",
          label: "Список",
          href: withFilters(
            `/w/${shellData.currentWorkspace.slug}/projects/${project.key}/list`
          ),
          Icon: ListChecks,
        },
        {
          id: "calendar",
          label: "Календарь",
          href: withFilters(
            `/w/${shellData.currentWorkspace.slug}/projects/${project.key}/calendar`
          ),
          Icon: Calendar,
        },
        {
          id: "analytics",
          label: "Статистика",
          href: `/w/${shellData.currentWorkspace.slug}/projects/${project.key}/analytics`,
          Icon: BarChart3,
        },
      ]
    : [];

  return (
    <>
      <header className="surface-glass sticky top-0 z-30 border-b border-[var(--color-border)]">
        {/* Верхняя глобальная полоса */}
        <div className="flex h-12 items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Открыть навигацию"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-secondary-foreground)] hover:text-[var(--color-foreground)] lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            <form
              onSubmit={handleSearchSubmit}
              className="flex h-8 w-full max-w-md items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)]/75 px-2.5 transition-colors hover:border-[var(--color-border-strong)] focus-within:border-[var(--color-accent)]"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--color-subtle-foreground)]" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchValue}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchValue(val);
                  applyQueryToUrl(val);
                }}
                placeholder="Поиск задач, ключей и проектов..."
                aria-label="Поиск задач и проектов"
                className="w-full bg-transparent text-xs text-[var(--color-foreground)] placeholder:text-[var(--color-subtle-foreground)] focus:outline-none"
              />
              {onOpenCommandPalette && (
                <button
                  type="button"
                  onClick={onOpenCommandPalette}
                  title="Открыть палитру команд (Ctrl+K)"
                  className="hidden shrink-0 cursor-pointer items-center rounded border border-[var(--color-border)] bg-[var(--color-column)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--color-muted-foreground)] transition-colors hover:border-[var(--color-border-strong)] hover:text-[var(--color-foreground)] sm:inline-flex"
                >
                  Ctrl K
                </button>
              )}
            </form>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden sm:block">
              <AvatarStack people={avatarPeople} maxVisible={4} size="sm" />
            </div>

            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                title={
                  theme === "dark"
                    ? "Включить светлую тему"
                    : "Включить тёмную тему"
                }
                aria-label={
                  theme === "dark"
                    ? "Включить светлую тему"
                    : "Включить тёмную тему"
                }
                className="tactile-press inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-secondary-foreground)] transition-colors hover:border-[var(--color-border-strong)] hover:text-[var(--color-foreground)]"
              >
                {theme === "dark" ? (
                  <Sun className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                )}
              </button>
            )}

            <NotificationsPopover
              initialUnreadCount={shellData.unreadNotificationsCount}
            />

            {/* Меню текущего пользователя */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Меню профиля"
                  className="tactile-press inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-1)] p-1 pr-2.5 text-xs font-medium text-[var(--color-foreground)] transition-colors hover:border-[var(--color-border-strong)] cursor-pointer"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--color-surface-2)] text-[11px] font-semibold text-[var(--color-accent)]">
                    {getInitials(shellData.currentUser.name)}
                  </span>
                  <span className="hidden max-w-[120px] truncate md:inline">
                    {shellData.currentUser.name}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  {ROLE_LABELS_RU[shellData.currentWorkspace.role]}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {onOpenProfile && (
                  <DropdownMenuItem onClick={onOpenProfile}>
                    <User className="h-4 w-4" />
                    Профиль и должность
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                  <Link href={`/w/${shellData.currentWorkspace.slug}/team`}>
                    <Users className="h-4 w-4" />
                    Команда пространства
                  </Link>
                </DropdownMenuItem>
                {onOpenShortcuts && (
                  <DropdownMenuItem onClick={onOpenShortcuts}>
                    <Keyboard className="h-4 w-4" />
                    Горячие клавиши
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                  <Link href="/">На главную страницу</Link>
                </DropdownMenuItem>
                {onToggleTheme && (
                  <DropdownMenuItem onClick={onToggleTheme}>
                    {theme === "dark" ? (
                      <Sun className="h-4 w-4" />
                    ) : (
                      <Moon className="h-4 w-4" />
                    )}
                    {theme === "dark" ? "Светлая тема" : "Тёмная тема"}
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => void signOut({ callbackUrl: "/login" })}
                  className="text-[var(--color-priority-critical-text)] focus:text-[var(--color-priority-critical-text)]"
                >
                  <LogOut className="h-4 w-4" />
                  Выйти из аккаунта
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Нижняя полоса контекста проекта */}
        {project && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[var(--color-subheader)] px-4 py-1.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <Link
                href={`/w/${shellData.currentWorkspace.slug}`}
                className="hidden truncate text-[var(--color-muted-foreground)] transition-colors hover:text-[var(--color-foreground)] sm:inline"
              >
                {shellData.currentWorkspace.name}
              </Link>
              <span
                className="hidden text-[var(--color-subtle-foreground)] sm:inline"
                aria-hidden="true"
              >
                /
              </span>
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: project.color }}
              />
              <h1 className="truncate font-semibold text-[var(--color-foreground)]">
                {project.name}
              </h1>
              <span className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--color-muted-foreground)]">
                {project.key}
              </span>

              {realtimeStatus !== "idle" && (
                <span
                  title={
                    realtimeStatus === "live"
                      ? "Синхронизация в реальном времени активна"
                      : "Восстановление соединения реального времени"
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                    realtimeStatus === "live"
                      ? "border-[var(--color-priority-low-border)] bg-[var(--color-priority-low-bg)] text-[var(--color-priority-low-text)]"
                      : "border-[var(--color-priority-high-border)] bg-[var(--color-priority-high-bg)] text-[var(--color-priority-high-text)]"
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      realtimeStatus === "live"
                        ? "bg-[#34D399]"
                        : "animate-pulse bg-[#F59E0B]"
                    )}
                    aria-hidden="true"
                  />
                  {realtimeStatus === "live" ? "Live" : "Сеть..."}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Сегментный переключатель представлений */}
              <div className="inline-flex rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] p-1">
                <AnimatedBackground
                  defaultValue={activeView}
                  className="rounded-lg border border-[var(--color-accent-border)] bg-[var(--color-surface-2)]"
                >
                  {projectViews.map((view) => {
                    const Icon = view.Icon;
                    return (
                      <Link
                        key={view.id}
                        href={view.href}
                        data-id={view.id}
                        className={cn(
                          "px-2.5 py-1 text-xs font-medium transition-colors",
                          activeView === view.id
                            ? "text-[var(--color-foreground)]"
                            : "text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">{view.label}</span>
                      </Link>
                    );
                  })}
                </AnimatedBackground>
              </div>

              {isViewer ? (
                <Badge variant="outline" className="gap-1.5 py-1">
                  <Eye className="h-3.5 w-3.5" />
                  Только просмотр
                </Badge>
              ) : (
                canCreateTask && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setQuickTaskOpen(true)}
                    className="h-8 rounded-xl px-3 text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Новая задача
                  </Button>
                )
              )}
            </div>
          </div>
        )}
      </header>

      {project && canCreateTask && (
        <QuickTaskDialog
          projectId={project.id}
          projectKey={project.key}
          columns={columns}
          open={quickTaskOpen}
          onOpenChange={setQuickTaskOpen}
        />
      )}
    </>
  );
}
