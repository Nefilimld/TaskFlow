"use client";

import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CreateWorkspaceDialog } from "@/components/layout/create-workspace-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ROLE_LABELS_RU } from "@/lib/rbac-labels";
import { cn } from "@/lib/utils";
import type { ShellWorkspaceItem } from "@/lib/workspaces/queries";

export function WorkspaceSwitcher({
  currentWorkspace,
  workspaces,
  collapsed,
  onNavigate,
}: {
  currentWorkspace: ShellWorkspaceItem;
  workspaces: ReadonlyArray<ShellWorkspaceItem>;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);

  const triggerContent = (
    <button
      type="button"
      aria-label="Переключить рабочее пространство"
      className={cn(
        "tactile-press flex w-full items-center gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)]/70 p-2 text-left transition-colors hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-2)] cursor-pointer",
        collapsed && "justify-center px-1.5"
      )}
    >
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white shadow-[var(--shadow-xs)]"
        style={{ backgroundColor: currentWorkspace.accentColor }}
      >
        {currentWorkspace.logoText}
      </span>

      {!collapsed && (
        <>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-semibold text-[var(--color-foreground)]">
              {currentWorkspace.name}
            </span>
            <span className="block truncate text-[11px] text-[var(--color-muted-foreground)]">
              {ROLE_LABELS_RU[currentWorkspace.role]}
            </span>
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-[var(--color-muted-foreground)]" />
        </>
      )}
    </button>
  );

  return (
    <>
      <DropdownMenu>
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>{triggerContent}</DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent side="right">
              {currentWorkspace.name}
            </TooltipContent>
          </Tooltip>
        ) : (
          <DropdownMenuTrigger asChild>{triggerContent}</DropdownMenuTrigger>
        )}

        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel>Рабочие пространства</DropdownMenuLabel>
          {workspaces.map((ws) => (
            <DropdownMenuItem
              key={ws.id}
              onClick={() => {
                onNavigate?.();
                router.push(`/w/${ws.slug}`);
              }}
              className="flex items-center justify-between gap-2"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white"
                  style={{ backgroundColor: ws.accentColor }}
                >
                  {ws.logoText}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium text-[var(--color-foreground)]">
                    {ws.name}
                  </span>
                  <span className="block text-[10px] text-[var(--color-muted-foreground)]">
                    {ROLE_LABELS_RU[ws.role]}
                  </span>
                </span>
              </span>
              {ws.id === currentWorkspace.id && (
                <Check className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" />
              )}
            </DropdownMenuItem>
          ))}

          <DropdownMenuSeparator />

          <DropdownMenuItem onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4 text-[var(--color-accent)]" />
            <span>Создать пространство</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  );
}
