"use client";

import type { WorkspaceRole } from "@prisma/client";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  Settings,
  Tag as TagIcon,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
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
import { Input } from "@/components/ui/input";
import { TagBadge } from "@/components/ui/tag-badge";
import { ViewTransition } from "@/components/ui/view-transition";
import { ROLE_LABELS_RU } from "@/lib/rbac-labels";
import { createMutationHeaders } from "@/lib/realtime-client";
import { cn } from "@/lib/utils";

export interface SettingsProjectItem {
  id: string;
  name: string;
  key: string;
  description: string | null;
  color: string;
  tasksCount: number;
}

export interface SettingsTagItem {
  id: string;
  name: string;
  color: string;
}

const ACCENT_PALETTE: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: "#2563EB", label: "Кобальтовый синий" },
  { hex: "#5FA6F9", label: "Океанский голубой" },
  { hex: "#38BDF8", label: "Небесный циан" },
  { hex: "#0D9488", label: "Морская бирюза" },
  { hex: "#34D399", label: "Изумрудный" },
  { hex: "#F59E0B", label: "Янтарный" },
  { hex: "#A78BFA", label: "Лавандовый" },
];

export function WorkspaceSettingsView({
  workspace,
  totalUserWorkspaces,
  initialProjects,
  initialTags,
}: {
  workspace: {
    id: string;
    name: string;
    slug: string;
    accentColor: string;
    role: WorkspaceRole;
  };
  totalUserWorkspaces: number;
  initialProjects: SettingsProjectItem[];
  initialTags: SettingsTagItem[];
}) {
  const router = useRouter();

  const canUpdateWorkspace = workspace.role === "ADMIN";
  const canDeleteWorkspace = workspace.role === "ADMIN";
  const canUpdateProject =
    workspace.role === "ADMIN" || workspace.role === "MANAGER";
  const canDeleteProject = workspace.role === "ADMIN";
  const canCreateTag = workspace.role !== "VIEWER";
  const canDeleteTag =
    workspace.role === "ADMIN" || workspace.role === "MANAGER";

  // 1. Параметры пространства
  const [wsName, setWsName] = useState(workspace.name);
  const [wsColor, setWsColor] = useState(workspace.accentColor);
  const [savedWsName, setSavedWsName] = useState(workspace.name);
  const [savedWsColor, setSavedWsColor] = useState(workspace.accentColor);
  const [isSavingWs, setIsSavingWs] = useState(false);

  // 2. Проекты
  const [projects, setProjects] =
    useState<SettingsProjectItem[]>(initialProjects);
  const [editingProject, setEditingProject] =
    useState<SettingsProjectItem | null>(null);
  const [editProjectName, setEditProjectName] = useState("");
  const [editProjectDescription, setEditProjectDescription] = useState("");
  const [editProjectColor, setEditProjectColor] = useState("#5FA6F9");
  const [isSavingProject, setIsSavingProject] = useState(false);

  const [deletingProject, setDeletingProject] =
    useState<SettingsProjectItem | null>(null);
  const [isDeletingProject, setIsDeletingProject] = useState(false);

  // 3. Теги
  const [tags, setTags] = useState<SettingsTagItem[]>(initialTags);
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState("#5FA6F9");
  const [isCreatingTag, setIsCreatingTag] = useState(false);
  const [deletingTagId, setDeletingTagId] = useState<string | null>(null);

  // 4. Удаление пространства
  const [deleteWsOpen, setDeleteWsOpen] = useState(false);
  const [isDeletingWs, setIsDeletingWs] = useState(false);

  const wsDirty =
    wsName.trim() !== savedWsName ||
    wsColor.toUpperCase() !== savedWsColor.toUpperCase();

  async function handleSaveWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canUpdateWorkspace || isSavingWs) return;

    const trimmed = wsName.trim();
    if (trimmed.length < 2) {
      toast.error("Название пространства должно содержать минимум 2 символа");
      return;
    }

    setIsSavingWs(true);
    try {
      const response = await fetch(`/api/workspaces/${workspace.id}`, {
        method: "PATCH",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ name: trimmed, accentColor: wsColor }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: { name: string; accentColor: string };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(
          payload.error?.message ?? "Не удалось обновить параметры пространства"
        );
        return;
      }

      setWsName(payload.data.name);
      setWsColor(payload.data.accentColor);
      setSavedWsName(payload.data.name);
      setSavedWsColor(payload.data.accentColor);
      toast.success("Параметры пространства сохранены");
      router.refresh();
    } catch {
      toast.error("Сетевая ошибка при сохранении настроек");
    } finally {
      setIsSavingWs(false);
    }
  }

  function openEditProject(project: SettingsProjectItem) {
    setEditingProject(project);
    setEditProjectName(project.name);
    setEditProjectDescription(project.description ?? "");
    setEditProjectColor(project.color);
  }

  async function handleSaveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingProject || !canUpdateProject || isSavingProject) return;

    const trimmedName = editProjectName.trim();
    if (trimmedName.length < 2) {
      toast.error("Название проекта должно содержать минимум 2 символа");
      return;
    }

    setIsSavingProject(true);
    try {
      const response = await fetch(`/api/projects/${editingProject.id}`, {
        method: "PATCH",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          name: trimmedName,
          description: editProjectDescription.trim() || null,
          color: editProjectColor,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: {
          id: string;
          name: string;
          description: string | null;
          color: string;
        };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(payload.error?.message ?? "Не удалось обновить проект");
        return;
      }

      const updated = payload.data;
      setProjects((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? {
                ...item,
                name: updated.name,
                description: updated.description,
                color: updated.color,
              }
            : item
        )
      );
      setEditingProject(null);
      toast.success("Проект обновлён");
      router.refresh();
    } catch {
      toast.error("Сетевая ошибка при обновлении проекта");
    } finally {
      setIsSavingProject(false);
    }
  }

  async function handleConfirmDeleteProject() {
    if (!deletingProject || !canDeleteProject || isDeletingProject) return;

    setIsDeletingProject(true);
    try {
      const response = await fetch(`/api/projects/${deletingProject.id}`, {
        method: "DELETE",
        headers: createMutationHeaders(),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: { message?: string };
      };

      if (!response.ok) {
        toast.error(payload.error?.message ?? "Не удалось удалить проект");
        return;
      }

      setProjects((prev) =>
        prev.filter((item) => item.id !== deletingProject.id)
      );
      toast.success(`Проект «${deletingProject.name}» удалён`);
      setDeletingProject(null);
      router.refresh();
    } catch {
      toast.error("Сетевая ошибка при удалении проекта");
    } finally {
      setIsDeletingProject(false);
    }
  }

  async function handleCreateTag(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreateTag || isCreatingTag) return;

    const trimmed = newTagName.trim();
    if (!trimmed) {
      toast.error("Введите название тега");
      return;
    }

    setIsCreatingTag(true);
    try {
      const response = await fetch(`/api/workspaces/${workspace.id}/tags`, {
        method: "POST",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ name: trimmed, color: newTagColor }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: SettingsTagItem;
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(payload.error?.message ?? "Не удалось создать тег");
        return;
      }

      const created = payload.data;
      setTags((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name, "ru"))
      );
      setNewTagName("");
      toast.success(`Тег «${created.name}» добавлен`);
      router.refresh();
    } catch {
      toast.error("Сетевая ошибка при создании тега");
    } finally {
      setIsCreatingTag(false);
    }
  }

  async function handleDeleteTag(tag: SettingsTagItem) {
    if (!canDeleteTag || deletingTagId) return;

    setDeletingTagId(tag.id);
    try {
      const response = await fetch(
        `/api/workspaces/${workspace.id}/tags/${tag.id}`,
        {
          method: "DELETE",
          headers: createMutationHeaders(),
        }
      );

      const payload = (await response.json().catch(() => ({}))) as {
        error?: { message?: string };
      };

      if (!response.ok) {
        toast.error(payload.error?.message ?? "Не удалось удалить тег");
        return;
      }

      setTags((prev) => prev.filter((item) => item.id !== tag.id));
      toast.success(`Тег «${tag.name}» удалён`);
      router.refresh();
    } catch {
      toast.error("Сетевая ошибка при удалении тега");
    } finally {
      setDeletingTagId(null);
    }
  }

  async function handleConfirmDeleteWorkspace() {
    if (!canDeleteWorkspace || totalUserWorkspaces <= 1 || isDeletingWs) return;

    setIsDeletingWs(true);
    try {
      const response = await fetch(`/api/workspaces/${workspace.id}`, {
        method: "DELETE",
        headers: createMutationHeaders(),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: { message?: string };
      };

      if (!response.ok) {
        toast.error(
          payload.error?.message ?? "Не удалось удалить рабочее пространство"
        );
        return;
      }

      toast.success("Рабочее пространство удалено");
      setDeleteWsOpen(false);
      router.push("/app");
      router.refresh();
    } catch {
      toast.error("Сетевая ошибка при удалении рабочего пространства");
    } finally {
      setIsDeletingWs(false);
    }
  }

  return (
    <ViewTransition className="space-y-6">
      {/* Заголовок */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
            <Settings className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)]">
              Настройки пространства
            </h1>
            <p className="text-sm text-[var(--color-muted-foreground)]">
              Параметры «{savedWsName}», управление проектами и справочник тегов
            </p>
          </div>
        </div>

        <Badge variant="default">{ROLE_LABELS_RU[workspace.role]}</Badge>
      </div>

      {/* 1. Основные параметры пространства */}
      <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-foreground)]">
              Основные параметры
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">
              {canUpdateWorkspace
                ? "Измените название и акцентный цвет рабочего пространства."
                : "Редактирование параметров пространства доступно только Администратору."}
            </p>
          </div>
          <span className="rounded-lg border border-[var(--color-border)] bg-[var(--color-column)] px-2.5 py-1 font-mono text-xs text-[var(--color-secondary-foreground)]">
            /w/{workspace.slug}
          </span>
        </div>

        <form onSubmit={(e) => void handleSaveWorkspace(e)} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <label
                htmlFor="ws-name-input"
                className="text-xs font-medium text-[var(--color-secondary-foreground)]"
              >
                Название пространства
              </label>
              <Input
                id="ws-name-input"
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                disabled={!canUpdateWorkspace || isSavingWs}
                maxLength={60}
                placeholder="Например: Продуктовая команда"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[var(--color-secondary-foreground)]">
                Акцентный цвет
              </span>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {ACCENT_PALETTE.map((swatch) => {
                  const isActive =
                    wsColor.toUpperCase() === swatch.hex.toUpperCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      disabled={!canUpdateWorkspace || isSavingWs}
                      title={swatch.label}
                      aria-label={swatch.label}
                      aria-pressed={isActive}
                      onClick={() => setWsColor(swatch.hex)}
                      className={cn(
                        "flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-60",
                        isActive
                          ? "border-white ring-2 ring-[var(--color-accent)]"
                          : "border-transparent"
                      )}
                      style={{ backgroundColor: swatch.hex }}
                    >
                      {isActive && (
                        <Check className="h-4 w-4 text-white drop-shadow" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {canUpdateWorkspace && (
            <div className="flex justify-end border-t border-[var(--color-border)] pt-4">
              <Button
                type="submit"
                disabled={!wsDirty || isSavingWs || wsName.trim().length < 2}
              >
                {isSavingWs && <Loader2 className="h-4 w-4 animate-spin" />}
                Сохранить изменения
              </Button>
            </div>
          )}
        </form>
      </section>

      {/* 2. Проекты пространства */}
      <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-4 w-4 text-[var(--color-accent)]" />
            <h2 className="text-base font-semibold text-[var(--color-foreground)]">
              Проекты пространства
            </h2>
            <Badge variant="secondary" className="tabular-nums">
              {projects.length}
            </Badge>
          </div>
        </div>
        <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
          Настройка названий, описаний и цветовых индикаторов проектов.
        </p>

        <div className="mt-4">
          {projects.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title="В пространстве пока нет проектов"
              description="Создайте первый проект через меню в левой боковой панели."
            />
          ) : (
            <div className="divide-y divide-[var(--color-border)] overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-column)]/60">
              {projects.map((project) => (
                <div
                  key={project.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: project.color }}
                      />
                      <span className="font-mono text-xs font-semibold text-[var(--color-muted-foreground)]">
                        {project.key}
                      </span>
                      <span className="truncate text-sm font-semibold text-[var(--color-foreground)]">
                        {project.name}
                      </span>
                      <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-secondary-foreground)] tabular-nums">
                        Задач: {project.tasksCount}
                      </span>
                    </div>
                    {project.description && (
                      <p className="truncate text-xs text-[var(--color-muted-foreground)]">
                        {project.description}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button asChild variant="ghost" size="sm">
                      <Link
                        href={`/w/${workspace.slug}/projects/${project.key}/board`}
                      >
                        Открыть доску
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>

                    {canUpdateProject && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Редактировать проект ${project.name}`}
                        onClick={() => openEditProject(project)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}

                    {canDeleteProject && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Удалить проект ${project.name}`}
                        onClick={() => setDeletingProject(project)}
                        className="text-[var(--color-muted-foreground)] hover:text-[var(--color-priority-critical-text)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. Справочник тегов */}
      <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TagIcon className="h-4 w-4 text-[var(--color-accent)]" />
            <h2 className="text-base font-semibold text-[var(--color-foreground)]">
              Теги пространства
            </h2>
            <Badge variant="secondary" className="tabular-nums">
              {tags.length}
            </Badge>
          </div>
        </div>
        <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
          Используются для фильтрации и маркировки задач на доске, в списке и
          календаре.
        </p>

        {canCreateTag && (
          <form
            onSubmit={(e) => void handleCreateTag(e)}
            className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-column)]/60 p-3"
          >
            <Input
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              maxLength={32}
              disabled={isCreatingTag}
              placeholder="Новый тег (например: Релиз)"
              className="h-9 min-w-[200px] flex-1"
            />

            <div className="flex items-center gap-1.5">
              {ACCENT_PALETTE.map((swatch) => {
                const active =
                  newTagColor.toUpperCase() === swatch.hex.toUpperCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    disabled={isCreatingTag}
                    title={swatch.label}
                    aria-label={`Цвет тега: ${swatch.label}`}
                    aria-pressed={active}
                    onClick={() => setNewTagColor(swatch.hex)}
                    className={cn(
                      "flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border transition-transform hover:scale-110",
                      active
                        ? "border-white ring-2 ring-[var(--color-accent)]"
                        : "border-transparent opacity-80 hover:opacity-100"
                    )}
                    style={{ backgroundColor: swatch.hex }}
                  />
                );
              })}
            </div>

            <Button
              type="submit"
              size="sm"
              disabled={isCreatingTag || newTagName.trim().length === 0}
            >
              {isCreatingTag ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Добавить тег
            </Button>
          </form>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {tags.length === 0 ? (
            <p className="text-xs text-[var(--color-subtle-foreground)]">
              Теги ещё не созданы.
            </p>
          ) : (
            tags.map((tag) => (
              <div
                key={tag.id}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-2)] pr-1.5"
              >
                <TagBadge
                  name={tag.name}
                  color={tag.color}
                  className="border-0 bg-transparent"
                />
                {canDeleteTag && (
                  <button
                    type="button"
                    disabled={deletingTagId === tag.id}
                    aria-label={`Удалить тег ${tag.name}`}
                    onClick={() => void handleDeleteTag(tag)}
                    className="flex h-4.5 w-4.5 cursor-pointer items-center justify-center rounded-full text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-priority-critical-bg)] hover:text-[var(--color-priority-critical-text)] disabled:opacity-50"
                  >
                    {deletingTagId === tag.id ? (
                      <Loader2 className="h-2.5 w-2.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-2.5 w-2.5" />
                    )}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {/* 4. Опасная зона (только ADMIN) */}
      {canDeleteWorkspace && (
        <section className="rounded-2xl border border-[var(--color-priority-critical-border)] bg-[var(--color-priority-critical-bg)]/40 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-priority-critical-text)]">
                <AlertTriangle className="h-4 w-4" />
                Опасная зона
              </div>
              <p className="text-xs text-[var(--color-secondary-foreground)]">
                {totalUserWorkspaces <= 1
                  ? "Нельзя удалить единственное рабочее пространство. Сначала создайте ещё одно пространство через меню слева."
                  : "Удаление рабочего пространства безвозвратно удалит все его проекты, колонки, задачи и файлы вложений."}
              </p>
            </div>

            <Button
              type="button"
              variant="destructive"
              disabled={totalUserWorkspaces <= 1}
              onClick={() => setDeleteWsOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
              Удалить пространство
            </Button>
          </div>
        </section>
      )}

      {/* Диалог редактирования проекта */}
      <Dialog
        open={Boolean(editingProject)}
        onOpenChange={(open) => {
          if (!open) setEditingProject(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Редактировать проект {editingProject?.key}
            </DialogTitle>
            <DialogDescription>
              Обновите название, описание и цвет проекта на панели навигации.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => void handleSaveProject(e)}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="edit-project-name"
                className="text-xs font-medium text-[var(--color-secondary-foreground)]"
              >
                Название проекта
              </label>
              <Input
                id="edit-project-name"
                value={editProjectName}
                onChange={(e) => setEditProjectName(e.target.value)}
                maxLength={80}
                disabled={isSavingProject}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-project-desc"
                className="text-xs font-medium text-[var(--color-secondary-foreground)]"
              >
                Описание (необязательно)
              </label>
              <textarea
                id="edit-project-desc"
                rows={3}
                value={editProjectDescription}
                onChange={(e) => setEditProjectDescription(e.target.value)}
                maxLength={400}
                disabled={isSavingProject}
                placeholder="Краткая цель или область проекта..."
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-3.5 py-2 text-sm text-[var(--color-foreground)] placeholder:text-[var(--color-subtle-foreground)] focus-visible:border-[var(--color-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-soft)] disabled:opacity-60"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--color-secondary-foreground)]">
                Цвет индикатора
              </span>
              <div className="flex flex-wrap gap-2">
                {ACCENT_PALETTE.map((swatch) => {
                  const active =
                    editProjectColor.toUpperCase() === swatch.hex.toUpperCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      disabled={isSavingProject}
                      aria-label={swatch.label}
                      onClick={() => setEditProjectColor(swatch.hex)}
                      className={cn(
                        "flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border transition-transform hover:scale-110",
                        active
                          ? "border-white ring-2 ring-[var(--color-accent)]"
                          : "border-transparent"
                      )}
                      style={{ backgroundColor: swatch.hex }}
                    >
                      {active && <Check className="h-3.5 w-3.5 text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isSavingProject}
                onClick={() => setEditingProject(null)}
              >
                Отмена
              </Button>
              <Button
                type="submit"
                disabled={isSavingProject || editProjectName.trim().length < 2}
              >
                {isSavingProject && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Сохранить
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Диалог удаления проекта */}
      <Dialog
        open={Boolean(deletingProject)}
        onOpenChange={(open) => {
          if (!open) setDeletingProject(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Удалить проект «{deletingProject?.name}»?</DialogTitle>
            <DialogDescription>
              Все колонки, задачи ({deletingProject?.tasksCount ?? 0}),
              подзадачи, комментарии и вложения проекта {deletingProject?.key}{" "}
              будут удалены безвозвратно.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isDeletingProject}
              onClick={() => setDeletingProject(null)}
            >
              Отмена
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeletingProject}
              onClick={() => void handleConfirmDeleteProject()}
            >
              {isDeletingProject && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Удалить проект
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Диалог удаления пространства */}
      <Dialog open={deleteWsOpen} onOpenChange={setDeleteWsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Удалить пространство «{savedWsName}»?</DialogTitle>
            <DialogDescription>
              Это действие необратимо. Будут удалены все проекты ({projects.length}
              ), задачи, теги и загруженные файлы внутри этого пространства.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isDeletingWs}
              onClick={() => setDeleteWsOpen(false)}
            >
              Отмена
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeletingWs}
              onClick={() => void handleConfirmDeleteWorkspace()}
            >
              {isDeletingWs && <Loader2 className="h-4 w-4 animate-spin" />}
              Удалить навсегда
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ViewTransition>
  );
}
