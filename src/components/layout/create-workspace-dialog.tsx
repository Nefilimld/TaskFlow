"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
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
import { cn } from "@/lib/utils";
import { createWorkspaceSchema } from "@/lib/validations/workspace";

const ACCENT_PRESETS = [
  "#2563EB",
  "#38BDF8",
  "#0D9488",
  "#7C3AED",
  "#DC6803",
  "#059669",
] as const;

export function CreateWorkspaceDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [accentColor, setAccentColor] = useState<string>(ACCENT_PRESETS[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const parsed = createWorkspaceSchema.safeParse({ name, accentColor });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Проверьте название");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: { slug: string; firstProjectKey: string };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        setErrorMessage(
          payload.error?.message ?? "Не удалось создать рабочее пространство"
        );
        setIsSubmitting(false);
        return;
      }

      toast.success(`Пространство «${parsed.data.name}» создано`);
      setName("");
      onOpenChange(false);
      router.push(
        `/w/${payload.data.slug}/projects/${payload.data.firstProjectKey}/board`
      );
      router.refresh();
    } catch {
      setErrorMessage("Сетевая ошибка при создании пространства");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Новое рабочее пространство</DialogTitle>
          <DialogDescription>
            В пространстве будут созданы стартовый проект и 5 базовых колонок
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
            <Label htmlFor="ws-name">Название пространства</Label>
            <Input
              id="ws-name"
              placeholder="Например, Команда разработки"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isSubmitting}
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label>Акцентный цвет</Label>
            <div className="flex flex-wrap gap-2">
              {ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-label={`Выбрать цвет ${preset}`}
                  onClick={() => setAccentColor(preset)}
                  className={cn(
                    "h-7 w-7 rounded-full border-2 transition-transform cursor-pointer",
                    accentColor === preset
                      ? "scale-110 border-white ring-2 ring-[var(--color-accent)]"
                      : "border-transparent opacity-80 hover:opacity-100"
                  )}
                  style={{ backgroundColor: preset }}
                />
              ))}
            </div>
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
                  Создание...
                </>
              ) : (
                "Создать пространство"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
