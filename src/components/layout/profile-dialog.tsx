"use client";

import { Loader2, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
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
import { createMutationHeaders } from "@/lib/realtime-client";

export function ProfileDialog({
  open,
  onOpenChange,
  currentUser,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUser: {
    name: string;
    email: string;
    username: string;
    title: string | null;
  };
}) {
  const router = useRouter();
  const [name, setName] = useState(currentUser.name);
  const [title, setTitle] = useState(currentUser.title ?? "");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(currentUser.name);
      setTitle(currentUser.title ?? "");
    }
  }, [open, currentUser.name, currentUser.title]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      toast.error("Имя должно содержать минимум 2 символа");
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          name: trimmedName,
          title: title.trim() || null,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: { message?: string };
      };

      if (!response.ok) {
        toast.error(payload.error?.message ?? "Не удалось обновить профиль");
        return;
      }

      toast.success("Профиль обновлён");
      onOpenChange(false);
      router.refresh();
    } catch {
      toast.error("Сетевая ошибка при сохранении профиля");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-4 w-4 text-[var(--color-accent)]" />
            Профиль и должность
          </DialogTitle>
          <DialogDescription>
            Обновите отображаемое имя и должность для команды рабочего
            пространства.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="profile-name"
              className="text-xs font-medium text-[var(--color-secondary-foreground)]"
            >
              Имя и фамилия
            </label>
            <Input
              id="profile-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              disabled={isSaving}
              placeholder="Например: Анна Морозова"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-title"
              className="text-xs font-medium text-[var(--color-secondary-foreground)]"
            >
              Должность (необязательно)
            </label>
            <Input
              id="profile-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={80}
              disabled={isSaving}
              placeholder="Например: Продуктовый дизайнер"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] p-3 text-xs sm:grid-cols-2">
            <div className="min-w-0">
              <span className="block text-[11px] text-[var(--color-muted-foreground)]">
                Электронная почта
              </span>
              <span className="mt-0.5 block truncate font-medium text-[var(--color-foreground)]">
                {currentUser.email}
              </span>
            </div>
            <div className="min-w-0">
              <span className="block text-[11px] text-[var(--color-muted-foreground)]">
                Логин для @упоминаний
              </span>
              <span className="mt-0.5 block truncate font-mono text-[var(--color-accent)]">
                @{currentUser.username}
              </span>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
            >
              Отмена
            </Button>
            <Button
              type="submit"
              disabled={isSaving || name.trim().length < 2}
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              Сохранить
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
