"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { CommandPalette } from "@/components/layout/command-palette";
import { ProfileDialog } from "@/components/layout/profile-dialog";
import { ShortcutsDialog } from "@/components/layout/shortcuts-dialog";
import type { RealtimeStatus } from "@/hooks/use-project-realtime";
import { extractFilterQueryString } from "@/lib/board/filters";
import type { WorkspaceShellData } from "@/lib/workspaces/queries";

export type WorkspaceTheme = "dark" | "light";

export const OPEN_QUICK_TASK_EVENT = "taskflow:open-quick-task";
export const FOCUS_HEADER_SEARCH_EVENT = "taskflow:focus-header-search";

const SIDEBAR_STORAGE_KEY = "taskflow.sidebar.collapsed";
const THEME_STORAGE_KEY = "taskflow.workspace.theme";

interface AppShellContextValue {
  shellData: WorkspaceShellData;
  openMobileMenu: () => void;
  realtimeStatus: RealtimeStatus;
  setRealtimeStatus: (status: RealtimeStatus) => void;
  theme: WorkspaceTheme;
  setTheme: (next: WorkspaceTheme) => void;
  toggleTheme: () => void;
  openCommandPalette: () => void;
  openProfileDialog: () => void;
  openShortcutsDialog: () => void;
}

const AppShellContext = createContext<AppShellContextValue | null>(null);

export function useAppShell(): AppShellContextValue {
  const ctx = useContext(AppShellContext);
  if (!ctx) {
    throw new Error("useAppShell должен вызываться внутри AppShell");
  }
  return ctx;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function AppShell({
  shellData,
  children,
}: {
  shellData: WorkspaceShellData;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeStatus>("idle");
  const [theme, setThemeState] = useState<WorkspaceTheme>("dark");

  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    try {
      const savedSidebar = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (savedSidebar === "true") {
        setCollapsed(true);
      }
      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === "light" || savedTheme === "dark") {
        setThemeState(savedTheme);
      }
    } catch {
      // Игнорируем недоступный localStorage
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.workspaceTheme = theme;
    return () => {
      delete document.documentElement.dataset.workspaceTheme;
    };
  }, [theme]);

  const setTheme = useCallback((next: WorkspaceTheme) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Игнорируем недоступный localStorage
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: WorkspaceTheme = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Игнорируем недоступный localStorage
      }
      return next;
    });
  }, []);

  const triggerQuickTask = useCallback(() => {
    if (shellData.currentWorkspace.role === "VIEWER") {
      return;
    }
    if (pathname.includes("/projects/")) {
      window.dispatchEvent(new CustomEvent(OPEN_QUICK_TASK_EVENT));
      return;
    }
    const firstProject = shellData.projects[0];
    if (firstProject) {
      router.push(
        `/w/${shellData.currentWorkspace.slug}/projects/${firstProject.key}/board`
      );
    }
  }, [
    pathname,
    router,
    shellData.currentWorkspace.role,
    shellData.currentWorkspace.slug,
    shellData.projects,
  ]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const isModK =
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        (event.key.toLowerCase() === "k" || event.code === "KeyK");

      if (isModK) {
        event.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      if (
        commandPaletteOpen ||
        profileOpen ||
        shortcutsOpen ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }

      if (isEditableElement(event.target)) {
        return;
      }

      if (document.querySelector('[role="dialog"]')) {
        return;
      }

      if (event.key === "/") {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent(FOCUS_HEADER_SEARCH_EVENT));
        return;
      }

      if (event.key === "?") {
        event.preventDefault();
        setShortcutsOpen(true);
        return;
      }

      const lower = event.key.toLowerCase();
      if (lower === "c" || lower === "с" || event.code === "KeyC") {
        if (shellData.currentWorkspace.role !== "VIEWER") {
          event.preventDefault();
          triggerQuickTask();
        }
        return;
      }

      if (
        event.key === "1" ||
        event.key === "2" ||
        event.key === "3" ||
        event.key === "4"
      ) {
        const match = pathname.match(/\/projects\/([^/]+)/);
        const projectKey =
          match?.[1]?.toUpperCase() ?? shellData.projects[0]?.key;
        if (!projectKey) return;

        const slug = shellData.currentWorkspace.slug;
        const filterQuery = extractFilterQueryString(
          new URLSearchParams(window.location.search)
        );
        const suffix = filterQuery ? `?${filterQuery}` : "";

        const viewMap: Record<string, string> = {
          "1": `/w/${slug}/projects/${projectKey}/board${suffix}`,
          "2": `/w/${slug}/projects/${projectKey}/list${suffix}`,
          "3": `/w/${slug}/projects/${projectKey}/calendar${suffix}`,
          "4": `/w/${slug}/projects/${projectKey}/analytics`,
        };

        const targetUrl = viewMap[event.key];
        if (targetUrl) {
          event.preventDefault();
          router.push(targetUrl);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    commandPaletteOpen,
    profileOpen,
    shortcutsOpen,
    pathname,
    router,
    shellData.currentWorkspace.role,
    shellData.currentWorkspace.slug,
    shellData.projects,
    triggerQuickTask,
  ]);

  function handleToggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Игнорируем недоступный localStorage
      }
      return next;
    });
  }

  return (
    <AppShellContext.Provider
      value={{
        shellData,
        openMobileMenu: () => setMobileOpen(true),
        realtimeStatus,
        setRealtimeStatus,
        theme,
        setTheme,
        toggleTheme,
        openCommandPalette: () => setCommandPaletteOpen(true),
        openProfileDialog: () => setProfileOpen(true),
        openShortcutsDialog: () => setShortcutsOpen(true),
      }}
    >
      <div
        data-surface="workspace"
        data-workspace-theme={theme}
        className="workspace-ambient flex min-h-[100svh] bg-[var(--color-background)] text-[var(--color-foreground)] transition-colors duration-200"
      >
        <AppSidebar
          shellData={shellData}
          collapsed={collapsed}
          onToggleCollapse={handleToggleCollapse}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">{children}</div>

        <CommandPalette
          open={commandPaletteOpen}
          onOpenChange={setCommandPaletteOpen}
          shellData={shellData}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onOpenQuickTask={triggerQuickTask}
        />

        <ProfileDialog
          open={profileOpen}
          onOpenChange={setProfileOpen}
          currentUser={shellData.currentUser}
        />

        <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      </div>
    </AppShellContext.Provider>
  );
}
