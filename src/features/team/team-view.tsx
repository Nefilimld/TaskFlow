"use client";

import type { WorkspaceRole } from "@prisma/client";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { Shield, Trash2, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ProjectHeader } from "@/components/layout/project-header";
import { useAppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ViewTransition } from "@/components/ui/view-transition";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  InviteMemberDialog,
  type TeamMemberRecord,
} from "@/features/team/invite-member-dialog";
import { RbacMatrix } from "@/features/team/rbac-matrix";
import { ROLE_LABELS_RU } from "@/lib/rbac-labels";
import { getInitials } from "@/lib/utils";

export function TeamView({
  initialMembers,
}: {
  initialMembers: TeamMemberRecord[];
}) {
  const {
    shellData,
    openMobileMenu,
    theme,
    toggleTheme,
    openCommandPalette,
    openProfileDialog,
    openShortcutsDialog,
  } = useAppShell();
  const [members, setMembers] = useState<TeamMemberRecord[]>(initialMembers);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<TeamMemberRecord | null>(
    null
  );

  const isAdmin = shellData.currentWorkspace.role === "ADMIN";
  const adminCount = members.filter((m) => m.role === "ADMIN").length;

  async function handleRoleChange(memberId: string, nextRole: WorkspaceRole) {
    const previous = members;
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, role: nextRole } : m))
    );
    setBusyMemberId(memberId);

    try {
      const response = await fetch(
        `/api/workspaces/${shellData.currentWorkspace.id}/members/${memberId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: nextRole }),
        }
      );

      const payload = (await response.json().catch(() => ({}))) as {
        data?: TeamMemberRecord;
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        setMembers(previous);
        toast.error(payload.error?.message ?? "Не удалось изменить роль");
        return;
      }

      toast.success(`Роль обновлена: ${ROLE_LABELS_RU[nextRole]}`);
    } catch {
      setMembers(previous);
      toast.error("Сетевая ошибка при обновлении роли");
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleRemoveMember() {
    if (!memberToRemove) {
      return;
    }

    const target = memberToRemove;
    setBusyMemberId(target.id);

    try {
      const response = await fetch(
        `/api/workspaces/${shellData.currentWorkspace.id}/members/${target.id}`,
        {
          method: "DELETE",
        }
      );

      const payload = (await response.json().catch(() => ({}))) as {
        error?: { message?: string };
      };

      if (!response.ok) {
        toast.error(payload.error?.message ?? "Не удалось удалить участника");
        return;
      }

      setMembers((prev) => prev.filter((m) => m.id !== target.id));
      toast.success(`Участник ${target.user.name} удалён из пространства`);
      setMemberToRemove(null);
    } catch {
      toast.error("Сетевая ошибка при удалении участника");
    } finally {
      setBusyMemberId(null);
    }
  }

  return (
    <>
      <ProjectHeader
        shellData={shellData}
        onOpenMobileMenu={openMobileMenu}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenCommandPalette={openCommandPalette}
        onOpenProfile={openProfileDialog}
        onOpenShortcuts={openShortcutsDialog}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        <ViewTransition className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
                Команда пространства
              </h1>
              <Badge variant="secondary" className="tabular-nums">
                {members.length}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
              Управление участниками рабочего пространства «
              {shellData.currentWorkspace.name}» и их ролями
            </p>
          </div>

          {isAdmin ? (
            <Button type="button" onClick={() => setInviteOpen(true)}>
              <UserPlus className="h-4 w-4" />
              Пригласить участника
            </Button>
          ) : (
            <Badge variant="outline" className="gap-1.5 py-1.5">
              <Shield className="h-3.5 w-3.5 text-[var(--color-accent)]" />
              Изменять состав может только Администратор
            </Badge>
          )}
        </div>

        {members.length === 0 ? (
          <EmptyState
            icon={Users}
            title="В пространстве пока нет участников"
            description="Пригласите коллег по email, чтобы совместно вести задачи на доске"
          />
        ) : (
          <section className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)]">
            <div className="divide-y divide-[var(--color-border)]">
              {members.map((member) => {
                const isSelf = member.user.id === shellData.currentUser.id;
                const isLastAdmin = member.role === "ADMIN" && adminCount <= 1;
                const isBusy = busyMemberId === member.id;

                return (
                  <div
                    key={member.id}
                    className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface-2)] text-xs font-semibold text-[var(--color-accent)]">
                        {getInitials(member.user.name)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-[var(--color-foreground)]">
                            {member.user.name}
                          </p>
                          {isSelf && <Badge variant="default">Вы</Badge>}
                          <span className="font-mono text-xs text-[var(--color-subtle-foreground)]">
                            @{member.user.username}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[var(--color-muted-foreground)]">
                          {member.user.title ?? "Участник команды"} •{" "}
                          {member.user.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 sm:shrink-0">
                      <span className="text-xs text-[var(--color-subtle-foreground)] tabular-nums">
                        С{" "}
                        {format(new Date(member.joinedAt), "d MMM yyyy", {
                          locale: ru,
                        })}
                      </span>

                      {isAdmin ? (
                        <Select
                          value={member.role}
                          disabled={isBusy || isLastAdmin}
                          onValueChange={(value) =>
                            void handleRoleChange(
                              member.id,
                              value as WorkspaceRole
                            )
                          }
                        >
                          <SelectTrigger className="w-44">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ADMIN">Администратор</SelectItem>
                            <SelectItem value="MANAGER">Менеджер</SelectItem>
                            <SelectItem value="MEMBER">Участник</SelectItem>
                            <SelectItem value="VIEWER">Наблюдатель</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge variant="secondary">
                          {ROLE_LABELS_RU[member.role]}
                        </Badge>
                      )}

                      {isAdmin && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={isBusy || isLastAdmin}
                          aria-label={`Удалить участника ${member.user.name}`}
                          onClick={() => setMemberToRemove(member)}
                          className="text-[var(--color-muted-foreground)] hover:text-[var(--color-priority-critical-text)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <RbacMatrix currentRole={shellData.currentWorkspace.role} />
        </ViewTransition>
      </main>

      <InviteMemberDialog
        workspaceId={shellData.currentWorkspace.id}
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onMemberAdded={(added) => setMembers((prev) => [...prev, added])}
      />

      <Dialog
        open={Boolean(memberToRemove)}
        onOpenChange={(open) => {
          if (!open) {
            setMemberToRemove(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Исключить участника?</DialogTitle>
            <DialogDescription>
              Пользователь {memberToRemove?.user.name} потеряет доступ к
              проектам и задачам пространства «
              {shellData.currentWorkspace.name}».
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setMemberToRemove(null)}
            >
              Отмена
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busyMemberId !== null}
              onClick={() => void handleRemoveMember()}
            >
              Исключить
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
