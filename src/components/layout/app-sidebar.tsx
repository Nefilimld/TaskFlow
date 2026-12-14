"use client";

import {
  ChevronsLeft,
  ChevronsRight,
  FolderKanban,
  LogOut,
  Plus,
  Settings,
  Users,
  X,
} from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { CreateProjectDialog } from "@/components/layout/create-project-dialog";
import { WorkspaceSwitcher } from "@/components/layout/workspace-switcher";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ROLE_LABELS_RU } from "@/lib/rbac-labels";
import { cn, getInitials } from "@/lib/utils";
import type { WorkspaceShellData } from "@/lib/workspaces/queries";

export function AppSidebar({
  shellData,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: {
  shellData: WorkspaceShellData;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();
  const [createProjectOpen, setCreateProjectOpen] = useState(false);

  const canCreateProject =
    shellData.currentWorkspace.role === "ADMIN" ||
    shellData.currentWorkspace.role === "MANAGER";

  const firstProjectKey = shellData.projects[0]?.key;
  const activeProjectMatch = pathname.match(/\/projects\/([^/]+)/);
  const activeProjectKey = activeProjectMatch?.[1]?.toUpperCase() ?? null;
  const boardTargetHref =
    activeProjectKey ?? firstProjectKey
      ? `/w/${shellData.currentWorkspace.slug}/projects/${activeProjectKey ?? firstProjectKey}/board`
      : `/w/${shellData.currentWorkspace.slug}`;

  const navItems = [
    {
      label: "Доска проектов",
      href: boardTargetHref,
      active: pathname.includes("/projects/"),
      Icon: FolderKanban,
    },
    {
      label: "Команда",
      href: `/w/${shellData.currentWorkspace.slug}/team`,
      active: pathname.endsWith("/team"),
      Icon: Users,
    },
    {
      label: "Настройки",
      href: `/w/${shellData.currentWorkspace.slug}/settings`,
      active: pathname.endsWith("/settings"),
      Icon: Settings,
    },
  ];

  function renderSidebarBody(isCompact: boolean) {
    return (
      <TooltipProvider delayDuration={180} skipDelayDuration={0}>
        <div className="flex h-full flex-col justify-between bg-[var(--color-sidebar)] text-[var(--color-foreground)]">
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Шапка сайдбара + кнопка сворачивания « */}
            <div
              className={cn(
                "flex h-12 shrink-0 items-center border-b border-[var(--color-border)] px-3.5",
                isCompact ? "justify-center" : "justify-between"
              )}
            >
              <Link
                href="/"
                onClick={onCloseMobile}
                className="flex items-center"
              >
                <BrandLogo compact={isCompact} tone="auto" />
              </Link>

              {!isCompact && (
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  aria-label="Свернуть боковую панель"
                  className="hidden h-7 w-7 items-center justify-center rounded-lg text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] lg:inline-flex cursor-pointer"
                >
                  <ChevronsLeft className="h-4 w-4" />
                </button>
              )}

              {mobileOpen && (
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Закрыть меню"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-muted-foreground)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] lg:hidden cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {isCompact && (
              <div className="hidden justify-center border-b border-[var(--color-border)] py-2 lg:flex">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={onToggleCollapse}
                      aria-label="Развернуть боковую панель"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] cursor-pointer"
                    >
                      <ChevronsRight className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Развернуть панель</TooltipContent>
                </Tooltip>
              </div>
            )}

            {/* Workspace Switcher */}
            <div className="px-3 pt-3">
              <WorkspaceSwitcher
                currentWorkspace={shellData.currentWorkspace}
                workspaces={shellData.workspaces}
                collapsed={isCompact}
                onNavigate={onCloseMobile}
              />
            </div>

            {/* Навигация и проекты */}
            <div className="mt-4 flex-1 space-y-5 overflow-y-auto px-3 pb-4">
              <div>
                {!isCompact && (
                  <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-subtle-foreground)]">
                    Разделы
                  </p>
                )}

                <nav
                  aria-label="Основные разделы"
                  className="mt-1.5 space-y-1"
                >
                  {navItems.map((item) => {
                    const Icon = item.Icon;
                    const linkNode = (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={onCloseMobile}
                        className={cn(
                          "relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                          isCompact && "justify-center px-2",
                          item.active
                            ? "bg-[image:var(--gradient-sidebar-active)] text-[var(--color-foreground)]"
                            : "text-[var(--color-muted-foreground)] hover:bg-[var(--color-surface-1)]/60 hover:text-[var(--color-foreground)]"
                        )}
                      >
                        {item.active && (
                          <span
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[var(--color-accent-indicator)]"
                            aria-hidden="true"
                          />
                        )}
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            item.active && "text-[var(--color-accent-indicator)]"
                          )}
                        />
                        {!isCompact && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </Link>
                    );

                    return isCompact ? (
                      <Tooltip key={item.href}>
                        <TooltipTrigger asChild>{linkNode}</TooltipTrigger>
                        <TooltipContent side="right">{item.label}</TooltipContent>
                      </Tooltip>
                    ) : (
                      linkNode
                    );
                  })}
                </nav>
              </div>

              <div className="border-t border-[var(--color-border)] pt-4">
                <div
                  className={cn(
                    "flex items-center px-2.5",
                    isCompact ? "justify-center" : "justify-between"
                  )}
                >
                  {!isCompact && (
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-subtle-foreground)]">
                      Мои проекты
                    </p>
                  )}
                  {canCreateProject && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          aria-label="Создать проект"
                          onClick={() => setCreateProjectOpen(true)}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="right">
                        Создать проект
                      </TooltipContent>
                    </Tooltip>
                  )}
                </div>

                <div className="mt-2 space-y-1">
                  {shellData.projects.map((project) => {
                    const isActive = activeProjectKey === project.key;
                    const href = `/w/${shellData.currentWorkspace.slug}/projects/${project.key}/board`;

                    const projectLink = (
                      <Link
                        key={project.id}
                        href={href}
                        onClick={onCloseMobile}
                        className={cn(
                          "relative flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors",
                          isCompact && "justify-center px-2",
                          isActive
                            ? "bg-[image:var(--gradient-sidebar-active)] font-medium text-[var(--color-foreground)]"
                            : "text-[var(--color-muted-foreground)] hover:bg-[var(--color-surface-1)]/60 hover:text-[var(--color-foreground)]"
                        )}
                      >
                        {isActive && (
                          <span
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[var(--color-accent-indicator)]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: project.color }}
                          />
                          {!isCompact && (
                            <span className="truncate">{project.name}</span>
                          )}
                        </span>

                        {!isCompact && (
                          <span className="rounded-full bg-[var(--color-surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-secondary-foreground)] tabular-nums">
                            {project.activeTasksCount}
                          </span>
                        )}
                      </Link>
                    );

                    return isCompact ? (
                      <Tooltip key={project.id}>
                        <TooltipTrigger asChild>{projectLink}</TooltipTrigger>
                        <TooltipContent side="right">
                          {project.name} ({project.activeTasksCount})
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      projectLink
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Карточка текущего пользователя и роли внизу */}
          <div className="shrink-0 border-t border-[var(--color-border)] p-3">
            {isCompact ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => void signOut({ callbackUrl: "/login" })}
                    aria-label="Выйти из аккаунта"
                    className="mx-auto flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface-2)] text-xs font-semibold text-[var(--color-accent)] cursor-pointer"
                  >
                    {getInitials(shellData.currentUser.name)}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  {shellData.currentUser.name} —{" "}
                  {ROLE_LABELS_RU[shellData.currentWorkspace.role]}
                </TooltipContent>
              </Tooltip>
            ) : (
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)]/70 p-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface-2)] text-xs font-semibold text-[var(--color-accent)]">
                    {getInitials(shellData.currentUser.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[var(--color-foreground)]">
                      {shellData.currentUser.name}
                    </p>
                    <p className="truncate text-[11px] text-[var(--color-muted-foreground)]">
                      @{shellData.currentUser.username}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Выйти"
                    onClick={() => void signOut({ callbackUrl: "/login" })}
                    className="rounded-lg p-1.5 text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-[var(--color-border)] pt-2">
                  <Badge variant="default" className="text-[10px]">
                    {ROLE_LABELS_RU[shellData.currentWorkspace.role]}
                  </Badge>
                  <span className="truncate text-[10px] text-[var(--color-subtle-foreground)]">
                    {shellData.currentUser.title ?? "Участник"}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </TooltipProvider>
    );
  }

  return (
    <>
      {/* Десктопный сайдбар */}
      <aside
        style={{
          width: collapsed
            ? "var(--sidebar-collapsed-width)"
            : "var(--sidebar-width)",
        }}
        className="hidden shrink-0 border-r border-[var(--color-border)] transition-[width] duration-200 ease-[var(--ease-out)] lg:block"
      >
        <div className="sticky top-0 h-[100svh]">
          {renderSidebarBody(collapsed)}
        </div>
      </aside>

      {/* Мобильный выдвижной Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            onClick={onCloseMobile}
            className="tf-overlay fixed inset-0 bg-[var(--color-backdrop)] backdrop-blur-sm"
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[272px] max-w-[85vw] border-r border-[var(--color-border-strong)] shadow-[var(--shadow-panel)]">
            {renderSidebarBody(false)}
          </aside>
        </div>
      )}

      <CreateProjectDialog
        workspaceId={shellData.currentWorkspace.id}
        workspaceSlug={shellData.currentWorkspace.slug}
        open={createProjectOpen}
        onOpenChange={setCreateProjectOpen}
      />
    </>
  );
}
