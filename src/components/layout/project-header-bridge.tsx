"use client";

import { useEffect } from "react";
import { useAppShell } from "@/components/layout/app-shell";
import { ProjectHeader } from "@/components/layout/project-header";
import type { QuickTaskColumnOption } from "@/components/layout/quick-task-dialog";
import { useProjectRealtime } from "@/hooks/use-project-realtime";

export function ProjectHeaderBridge({
  project,
  columns,
}: {
  project?: {
    id: string;
    name: string;
    key: string;
    color: string;
  };
  columns?: ReadonlyArray<QuickTaskColumnOption>;
}) {
  const {
    shellData,
    openMobileMenu,
    setRealtimeStatus,
    theme,
    toggleTheme,
    openCommandPalette,
    openProfileDialog,
    openShortcutsDialog,
  } = useAppShell();
  const realtimeStatus = useProjectRealtime(project?.id ?? null);

  useEffect(() => {
    setRealtimeStatus(realtimeStatus);
  }, [realtimeStatus, setRealtimeStatus]);

  return (
    <ProjectHeader
      shellData={shellData}
      onOpenMobileMenu={openMobileMenu}
      project={project}
      columns={columns}
      realtimeStatus={realtimeStatus}
      theme={theme}
      onToggleTheme={toggleTheme}
      onOpenCommandPalette={openCommandPalette}
      onOpenProfile={openProfileDialog}
      onOpenShortcuts={openShortcutsDialog}
    />
  );
}
