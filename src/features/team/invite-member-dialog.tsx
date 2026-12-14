"use client";

import type { WorkspaceRole } from "@prisma/client";
import { Loader2, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { addMemberSchema } from "@/lib/validations/workspace";

export interface TeamMemberRecord {
  id: string;
  role: WorkspaceRole;
  joinedAt: string;
  user: {
    id: string;
    name: string;
    username: string;
    email: string;
    image: string | null;
    title: string | null;
    isDemo: boolean;
  };
}

export function InviteMemberDialog({
  workspaceId,
  open,
  onOpenChange,
  onMemberAdded,
}: {
  workspaceId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMemberAdded: (member: TeamMemberRecord) => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<WorkspaceRole>("MEMBER");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const parsed = addMemberSchema.safeParse({ email, role });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Проверьте email");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: TeamMemberRecord;
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        setErrorMessage(
          payload.error?.message ?? "Не удалось добавить участника"
        );
        setIsSubmitting(false);
        return;
      }

      toast.success(`Участник ${payload.data.user.name} добавлен в команду`);
      onMemberAdded(payload.data);
      setEmail("");
      setRole("MEMBER");
      onOpenChange(false);
    } catch {
      setErrorMessage("Сетевая ошибка при добавлении участника");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Добавить участника в команду</DialogTitle>
          <DialogDescription>
            Укажите email зарегистрированного пользователя TaskFlow и выберите
            роль доступа
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--color-priority-critical-border)] bg-[var(--color-priority-critical-bg)] px-3.5 py-2.5 text-xs text-[var(--color-priority-critical-text)]"
            >
              {errorMessage}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="invite-email">Электронная почта</Label>
            <Input
              id="invite-email"
              type="email"
              placeholder="colleague@company.ru"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <Label>Роль в пространстве</Label>
            <Select
              value={role}
              onValueChange={(value) => setRole(value as WorkspaceRole)}
              disabled={isSubmitting}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ADMIN">Администратор — полный доступ</SelectItem>
                <SelectItem value="MANAGER">Менеджер — проекты и колонки</SelectItem>
                <SelectItem value="MEMBER">Участник — задачи и чек-листы</SelectItem>
                <SelectItem value="VIEWER">Наблюдатель — только просмотр</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Отмена
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Добавление...
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  Добавить
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
