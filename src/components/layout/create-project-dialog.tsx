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
import { cn, slugifyRu } from "@/lib/utils";
import { createProjectSchema } from "@/lib/validations/workspace";

const PROJECT_COLORS = [
  "#5FA6F9",
  "#38BDF8",
  "#34D399",
  "#F59E0B",
  "#A78BFA",
  "#F87171",
] as const;

function suggestProjectKey(name: string): string {
  const letters = slugifyRu(name, "PRJ")
    .replace(/[^a-z0-9]/gi, "")
    .toUpperCase();
  return (letters.slice(0, 4) || "PRJ").padEnd(2, "X");
}

export function CreateProjectDialog({
  workspaceId,
  workspaceSlug,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  workspaceSlug: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [keyEdited, setKeyEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<string>(PROJECT_COLORS[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleNameChange(value: string) {
    setName(value);
    if (!keyEdited) {
      setKey(value.trim().length > 1 ? suggestProjectKey(value) : "");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const parsed = createProjectSchema.safeParse({
      name,
      key,
      description,
      color,
    });

    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? "Проверьте поля формы"
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: { key: string; name: string };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        setErrorMessage(payload.error?.message ?? "Не удалось создать проект");
        setIsSubmitting(false);
        return;
      }

      toast.success(`Проект «${payload.data.name}» создан`);
      setName("");
      setKey("");
      setKeyEdited(false);
      setDescription("");
      onOpenChange(false);
      router.push(
        `/w/${workspaceSlug}/projects/${payload.data.key}/board`
      );
      router.refresh();
    } catch {
      setErrorMessage("Сетевая ошибка при создании проекта");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Новый проект</DialogTitle>
          <DialogDescription>
            Ключ проекта используется в номерах задач (например, CRM-12)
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_130px]">
            <div className="space-y-1.5">
              <Label htmlFor="prj-name">Название</Label>
              <Input
                id="prj-name"
                placeholder="Например, Портал клиентов"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                disabled={isSubmitting}
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prj-key">Ключ</Label>
              <Input
                id="prj-key"
                placeholder="CRM"
                maxLength={8}
                value={key}
                onChange={(e) => {
                  setKeyEdited(true);
                  setKey(e.target.value.toUpperCase());
                }}
                disabled={isSubmitting}
                className="font-mono uppercase"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prj-desc">Описание (необязательно)</Label>
            <Input
              id="prj-desc"
              placeholder="Краткая цель проекта или команды"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-2">
            <Label>Цвет индикатора</Label>
            <div className="flex flex-wrap gap-2">
              {PROJECT_COLORS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-label={`Цвет проекта ${preset}`}
                  onClick={() => setColor(preset)}
                  className={cn(
                    "h-7 w-7 rounded-full border-2 transition-transform cursor-pointer",
                    color === preset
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
                "Создать проект"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
