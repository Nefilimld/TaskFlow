"use client";

import type { TaskPriority, WorkspaceRole } from "@prisma/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bold,
  Calendar,
  Check,
  Code,
  History,
  ImagePlus,
  Italic,
  Link as LinkIcon,
  Link2,
  List,
  ListTodo,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import { toast } from "sonner";
import { AnimatedBackground } from "@/components/motion-primitives/animated-background";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeletons";
import { TagBadge } from "@/components/ui/tag-badge";
import { ActivitySection } from "@/features/task-detail/activity-section";
import { AttachmentsSection } from "@/features/task-detail/attachments-section";
import { CommentsSection } from "@/features/task-detail/comments-section";
import { SubtasksSection } from "@/features/task-detail/subtasks-section";
import { createMutationHeaders } from "@/lib/realtime-client";
import { cn, getInitials } from "@/lib/utils";
import type {
  AttachmentDto,
  BoardColumnDto,
  BoardMemberDto,
  BoardTagDto,
  BoardTaskCardDto,
  CommentDto,
  SubtaskDto,
  TaskDetailDto,
} from "@/types/board";

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function safeMarkdownUrl(url: string): string {
  try {
    const parsed = new URL(url, "https://example.com");
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return url;
    }
    return "";
  } catch {
    return "";
  }
}

export function TaskDetailDrawer({
  taskId,
  projectId,
  projectKey,
  workspaceId,
  columns,
  members,
  tags,
  currentUserId,
  currentRole,
  onClose,
  onBoardSync,
  onTaskDeleted,
  onTagCreated,
}: {
  taskId: string | null;
  projectId: string;
  projectKey: string;
  workspaceId: string;
  columns: ReadonlyArray<BoardColumnDto>;
  members: ReadonlyArray<BoardMemberDto>;
  tags: ReadonlyArray<BoardTagDto>;
  currentUserId: string;
  currentRole: WorkspaceRole;
  onClose: () => void;
  onBoardSync: (card: BoardTaskCardDto) => void;
  onTaskDeleted: (deletedTaskId: string, columnId: string) => void;
  onTagCreated: (tag: BoardTagDto) => void;
}) {
  const queryClient = useQueryClient();
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const descriptionTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "history">("overview");
  const [titleDraft, setTitleDraft] = useState("");
  const [editingDescription, setEditingDescription] = useState(false);
  const [descriptionPreviewMode, setDescriptionPreviewMode] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState("");
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeletingTask, setIsDeletingTask] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [isCreatingTag, setIsCreatingTag] = useState(false);

  const isViewer = currentRole === "VIEWER";
  const canEdit = !isViewer;
  const canAssignAny = currentRole === "ADMIN" || currentRole === "MANAGER";
  const canDeleteTask = currentRole === "ADMIN";

  const detailQuery = useQuery<TaskDetailDto>({
    queryKey: ["task-detail", taskId],
    enabled: Boolean(taskId),
    queryFn: async () => {
      const response = await fetch(`/api/tasks/${taskId}`);
      const payload = (await response.json().catch(() => ({}))) as {
        data?: TaskDetailDto;
        error?: { message?: string };
      };
      if (!response.ok || !payload.data) {
        throw new Error(payload.error?.message ?? "Не удалось загрузить задачу");
      }
      return payload.data;
    },
  });

  const detail = detailQuery.data;

  useEffect(() => {
    setActiveTab("overview");
    setEditingDescription(false);
    setDescriptionPreviewMode(false);
  }, [taskId]);

  useEffect(() => {
    if (detail) {
      setTitleDraft(detail.title);
      setDescriptionDraft(detail.description ?? "");
    }
  }, [detail]);

  useEffect(() => {
    if (!taskId) return;
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !deleteConfirmOpen &&
        document.querySelectorAll('[role="dialog"]').length <= 1
      ) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [taskId, deleteConfirmOpen, onClose]);

  function refreshDetail() {
    if (taskId) {
      void queryClient.invalidateQueries({ queryKey: ["task-detail", taskId] });
    }
  }

  function updateBoardCardPartial(
    updater: (prev: BoardTaskCardDto) => BoardTaskCardDto
  ) {
    if (!taskId) return;
    const snapshot = queryClient.getQueryData<{
      columns: BoardColumnDto[];
    }>(["project-board", projectId]);

    if (!snapshot) return;
    for (const col of snapshot.columns) {
      const found = col.tasks.find((t) => t.id === taskId);
      if (found) {
        onBoardSync(updater(found));
        break;
      }
    }
  }

  async function patchTask(
    patch: Record<string, unknown>,
    successToast?: string
  ) {
    if (!taskId || !canEdit || !detail) return;

    const previousDetail = detail;

    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(patch),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: { detail: TaskDetailDto; card: BoardTaskCardDto };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        queryClient.setQueryData(["task-detail", taskId], previousDetail);
        toast.error(payload.error?.message ?? "Не удалось сохранить изменения");
        return;
      }

      queryClient.setQueryData(["task-detail", taskId], payload.data.detail);
      onBoardSync(payload.data.card);
      if (successToast) {
        toast.success(successToast);
      }
    } catch {
      queryClient.setQueryData(["task-detail", taskId], previousDetail);
      toast.error("Сетевая ошибка при сохранении");
    }
  }

  async function handleTitleCommit() {
    if (!detail || !canEdit) return;
    const trimmed = titleDraft.trim();
    if (trimmed.length < 2 || trimmed === detail.title) {
      setTitleDraft(detail.title);
      return;
    }
    await patchTask({ title: trimmed });
  }

  async function handleSaveDescription() {
    if (!detail || !canEdit) return;
    const normalized = descriptionDraft.trim() ? descriptionDraft.trim() : null;
    setEditingDescription(false);
    setDescriptionPreviewMode(false);
    if (normalized === detail.description) return;
    await patchTask({ description: normalized }, "Описание обновлено");
  }

  function applyMarkdownFormat(
    kind: "bold" | "italic" | "list" | "checklist" | "code" | "link"
  ) {
    const textarea = descriptionTextareaRef.current;
    const start = textarea?.selectionStart ?? descriptionDraft.length;
    const end = textarea?.selectionEnd ?? descriptionDraft.length;
    const before = descriptionDraft.slice(0, start);
    const selected = descriptionDraft.slice(start, end);
    const after = descriptionDraft.slice(end);

    let insertText = "";
    let selStartOffset = 0;
    let selEndOffset = 0;

    switch (kind) {
      case "bold": {
        const inner = selected || "жирный текст";
        insertText = `**${inner}**`;
        selStartOffset = 2;
        selEndOffset = 2 + inner.length;
        break;
      }
      case "italic": {
        const inner = selected || "курсив";
        insertText = `*${inner}*`;
        selStartOffset = 1;
        selEndOffset = 1 + inner.length;
        break;
      }
      case "code": {
        if (selected.includes("\n")) {
          insertText = `\n\`\`\`\n${selected}\n\`\`\`\n`;
          selStartOffset = 5;
          selEndOffset = 5 + selected.length;
        } else {
          const inner = selected || "код";
          insertText = `\`${inner}\``;
          selStartOffset = 1;
          selEndOffset = 1 + inner.length;
        }
        break;
      }
      case "list": {
        if (selected) {
          insertText = selected
            .split("\n")
            .map((line) => (line.startsWith("- ") ? line : `- ${line}`))
            .join("\n");
          selStartOffset = 0;
          selEndOffset = insertText.length;
        } else {
          const needsNewline = before.length > 0 && !before.endsWith("\n");
          const prefix = needsNewline ? "\n- " : "- ";
          const inner = "Пункт списка";
          insertText = `${prefix}${inner}`;
          selStartOffset = prefix.length;
          selEndOffset = insertText.length;
        }
        break;
      }
      case "checklist": {
        if (selected) {
          insertText = selected
            .split("\n")
            .map((line) => (line.startsWith("- [") ? line : `- [ ] ${line}`))
            .join("\n");
          selStartOffset = 0;
          selEndOffset = insertText.length;
        } else {
          const needsNewline = before.length > 0 && !before.endsWith("\n");
          const prefix = needsNewline ? "\n- [ ] " : "- [ ] ";
          const inner = "Пункт чек-листа";
          insertText = `${prefix}${inner}`;
          selStartOffset = prefix.length;
          selEndOffset = insertText.length;
        }
        break;
      }
      case "link": {
        const label = selected || "текст ссылки";
        insertText = `[${label}](https://)`;
        selStartOffset = label.length + 3;
        selEndOffset = label.length + 11;
        break;
      }
    }

    const nextValue = `${before}${insertText}${after}`;
    setDescriptionDraft(nextValue);

    window.requestAnimationFrame(() => {
      const el = descriptionTextareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(start + selStartOffset, start + selEndOffset);
    });
  }

  async function handleUploadCover(file: File) {
    if (!taskId || !canEdit) return;
    setIsUploadingCover(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("setAsCover", "true");

      const response = await fetch(`/api/tasks/${taskId}/attachments`, {
        method: "POST",
        headers: createMutationHeaders(),
        body: formData,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: {
          attachment: AttachmentDto;
          attachmentCount: number;
          coverUrl?: string | null;
        };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(payload.error?.message ?? "Не удалось загрузить обложку");
        return;
      }

      refreshDetail();
      updateBoardCardPartial((prev) => ({
        ...prev,
        coverUrl: payload.data?.coverUrl ?? prev.coverUrl,
        attachmentCount: payload.data?.attachmentCount ?? prev.attachmentCount,
      }));
      toast.success("Обложка задачи обновлена");
    } catch {
      toast.error("Сетевая ошибка при загрузке обложки");
    } finally {
      setIsUploadingCover(false);
      if (coverInputRef.current) {
        coverInputRef.current.value = "";
      }
    }
  }

  async function handleRemoveCover() {
    await patchTask(
      { coverUrl: null, coverAttachmentId: null },
      "Обложка удалена"
    );
  }

  async function handleCreateTag() {
    const trimmed = newTagName.trim();
    if (!trimmed || !canEdit || !detail) return;
    setIsCreatingTag(true);
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/tags`, {
        method: "POST",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ name: trimmed, color: "#5FA6F9" }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: BoardTagDto;
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(payload.error?.message ?? "Не удалось создать тег");
        return;
      }

      onTagCreated(payload.data);
      setNewTagName("");
      const nextTagIds = [...detail.tags.map((t) => t.id), payload.data.id];
      await patchTask({ tagIds: nextTagIds }, `Тег «${payload.data.name}» добавлен`);
    } catch {
      toast.error("Сетевая ошибка при создании тега");
    } finally {
      setIsCreatingTag(false);
    }
  }

  async function handleDeleteTask() {
    if (!taskId || !canDeleteTask || !detail) return;
    setIsDeletingTask(true);
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "DELETE",
        headers: createMutationHeaders(),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: { message?: string };
      };

      if (!response.ok) {
        toast.error(payload.error?.message ?? "Не удалось удалить задачу");
        return;
      }

      toast.success(`Задача ${projectKey}-${detail.number} удалена`);
      setDeleteConfirmOpen(false);
      onTaskDeleted(taskId, detail.columnId);
      onClose();
    } catch {
      toast.error("Сетевая ошибка при удалении задачи");
    } finally {
      setIsDeletingTask(false);
    }
  }

  function handleCopyLink() {
    if (!detail) return;
    const url = `${window.location.origin}/w/${detail.workspaceSlug}/projects/${detail.projectKey}/board?task=${detail.projectKey}-${detail.number}`;
    void navigator.clipboard.writeText(url);
    toast.success("Ссылка на задачу скопирована");
  }

  return (
    <AnimatePresence>
      {taskId && (
        <div
          data-surface="workspace"
          className="fixed inset-0 z-50 flex justify-end"
        >
          {/* Затемнённый фон */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            onClick={onClose}
            className="fixed inset-0 bg-[var(--color-backdrop)] backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Выдвижная панель справа */}
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Детали задачи"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
            className="relative z-10 flex h-full w-full max-w-[660px] flex-col border-l border-[var(--color-border-strong)] bg-[var(--color-surface-1)] text-[var(--color-foreground)] shadow-[var(--shadow-panel)]"
          >
            {/* Липкая верхняя панель */}
            <header className="surface-glass flex shrink-0 items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="rounded-lg border border-[var(--color-border)] bg-[var(--color-column)] px-2 py-1 font-mono text-xs font-semibold text-[var(--color-accent)] tabular-nums">
                  {detail ? `${projectKey}-${detail.number}` : `${projectKey}-...`}
                </span>
                {isViewer && <Badge variant="outline">Только просмотр</Badge>}
              </div>

              <div className="flex items-center gap-1.5">
                {detail && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCopyLink}
                    className="h-8 gap-1.5 px-2.5 text-xs"
                  >
                    <LinkIcon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Ссылка</span>
                  </Button>
                )}

                {canDeleteTask && detail && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Удалить задачу"
                    onClick={() => setDeleteConfirmOpen(true)}
                    className="h-8 w-8 text-[var(--color-muted-foreground)] hover:text-[var(--color-priority-critical-text)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Закрыть карточку задачи"
                  onClick={onClose}
                  className="h-8 w-8"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </header>

            {/* Содержимое */}
            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              {detailQuery.isLoading ? (
                <div className="space-y-4">
                  <Skeleton className="h-36 w-full rounded-2xl" />
                  <Skeleton className="h-7 w-3/4" />
                  <Skeleton className="h-24 w-full rounded-xl" />
                  <Skeleton className="h-40 w-full rounded-xl" />
                </div>
              ) : detailQuery.isError || !detail ? (
                <div className="rounded-2xl border border-[var(--color-priority-critical-border)] bg-[var(--color-priority-critical-bg)] p-5 text-sm text-[var(--color-priority-critical-text)]">
                  <p>
                    {detailQuery.error instanceof Error
                      ? detailQuery.error.message
                      : "Не удалось загрузить детали задачи"}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void detailQuery.refetch()}
                    className="mt-3"
                  >
                    Повторить
                  </Button>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Обложка карточки */}
                  <div>
                    <input
                      ref={coverInputRef}
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          void handleUploadCover(file);
                        }
                      }}
                    />

                    {detail.coverUrl ? (
                      <div className="group relative overflow-hidden rounded-2xl border border-[var(--color-border)]">
                        {/* eslint-disable-next-line @next/next/no-img-element -- обложка может загружаться через защищённый /api/attachments/... */}
                        <img
                          src={detail.coverUrl}
                          alt={detail.title}
                          className="aspect-[16/9] max-h-52 w-full object-cover"
                        />
                        {canEdit && (
                          <div className="absolute right-3 top-3 flex gap-1.5 opacity-95">
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={isUploadingCover}
                              onClick={() => coverInputRef.current?.click()}
                              className="h-7.5 px-2.5 text-xs"
                            >
                              {isUploadingCover ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <ImagePlus className="h-3.5 w-3.5" />
                              )}
                              Заменить
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={() => void handleRemoveCover()}
                              className="h-7.5 px-2.5 text-xs"
                            >
                              Убрать
                            </Button>
                          </div>
                        )}
                      </div>
                    ) : (
                      canEdit && (
                        <button
                          type="button"
                          disabled={isUploadingCover}
                          onClick={() => coverInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[var(--color-border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted-foreground)] transition-colors hover:border-[var(--color-accent-border)] hover:text-[var(--color-foreground)] cursor-pointer"
                        >
                          {isUploadingCover ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <ImagePlus className="h-3.5 w-3.5" />
                          )}
                          Добавить обложку
                        </button>
                      )
                    )}
                  </div>

                  {/* Заголовок задачи */}
                  <div>
                    {canEdit ? (
                      <input
                        type="text"
                        value={titleDraft}
                        onChange={(e) => setTitleDraft(e.target.value)}
                        onBlur={() => void handleTitleCommit()}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.currentTarget.blur();
                          }
                        }}
                        aria-label="Заголовок задачи"
                        className="w-full rounded-xl border border-transparent bg-transparent px-1 py-1 text-xl font-semibold leading-tight text-[var(--color-foreground)] transition-colors hover:border-[var(--color-border)] focus:border-[var(--color-accent)] focus:bg-[var(--color-column)] focus:outline-none"
                      />
                    ) : (
                      <h2 className="text-xl font-semibold leading-tight text-[var(--color-foreground)]">
                        {detail.title}
                      </h2>
                    )}
                  </div>

                  {/* Переключатель Обзор / История */}
                  <div className="inline-flex rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] p-1">
                    <AnimatedBackground
                      defaultValue={activeTab}
                      onValueChange={(value) => {
                        if (value === "overview" || value === "history") {
                          setActiveTab(value);
                        }
                      }}
                      className="rounded-lg border border-[var(--color-accent-border)] bg-[var(--color-surface-2)]"
                    >
                      <button
                        type="button"
                        data-id="overview"
                        className="px-3 py-1.5 text-xs font-medium text-[var(--color-muted-foreground)] data-[checked=true]:text-[var(--color-foreground)] cursor-pointer"
                      >
                        Обзор
                      </button>
                      <button
                        type="button"
                        data-id="history"
                        className="px-3 py-1.5 text-xs font-medium text-[var(--color-muted-foreground)] data-[checked=true]:text-[var(--color-foreground)] cursor-pointer"
                      >
                        <History className="h-3.5 w-3.5" />
                        История
                        <span className="rounded-full bg-[var(--color-surface-3)] px-1.5 py-0.5 text-[10px] tabular-nums">
                          {detail.activities.length}
                        </span>
                      </button>
                    </AnimatedBackground>
                  </div>

                  {activeTab === "history" ? (
                    <ActivitySection activities={detail.activities} />
                  ) : (
                    <>
                      {/* Свойства задачи (линии divide-y без лишних карточек) */}
                      <div className="divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-column)]">
                        {/* Статус (Колонка) */}
                        <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                          <span className="text-xs text-[var(--color-muted-foreground)]">
                            Колонка
                          </span>
                          <div className="w-52">
                            <Select
                              value={detail.columnId}
                              disabled={!canEdit}
                              onValueChange={(value) =>
                                void patchTask({ columnId: value })
                              }
                            >
                              <SelectTrigger className="h-8 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {columns.map((col) => (
                                  <SelectItem key={col.id} value={col.id}>
                                    {col.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        {/* Приоритет */}
                        <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                          <span className="text-xs text-[var(--color-muted-foreground)]">
                            Приоритет
                          </span>
                          <div className="w-52">
                            <Select
                              value={detail.priority}
                              disabled={!canEdit}
                              onValueChange={(value) =>
                                void patchTask({
                                  priority: value as TaskPriority,
                                })
                              }
                            >
                              <SelectTrigger className="h-8 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="CRITICAL">
                                  Критический
                                </SelectItem>
                                <SelectItem value="HIGH">Высокий</SelectItem>
                                <SelectItem value="MEDIUM">Средний</SelectItem>
                                <SelectItem value="LOW">Низкий</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        {/* Дедлайн */}
                        <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                          <span className="flex items-center gap-1.5 text-xs text-[var(--color-muted-foreground)]">
                            <Calendar className="h-3.5 w-3.5" />
                            Дедлайн
                          </span>
                          <div className="flex w-52 items-center gap-1.5">
                            <input
                              type="date"
                              disabled={!canEdit}
                              value={toDateInputValue(detail.dueDate)}
                              onChange={(e) => {
                                const val = e.target.value;
                                void patchTask({
                                  dueDate: val
                                    ? new Date(`${val}T18:00:00`).toISOString()
                                    : null,
                                });
                              }}
                              className="h-8 flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] px-2.5 text-xs text-[var(--color-foreground)] tabular-nums focus:border-[var(--color-accent)] focus:outline-none disabled:opacity-60"
                            />
                            {canEdit && detail.dueDate && (
                              <button
                                type="button"
                                aria-label="Сбросить дедлайн"
                                onClick={() => void patchTask({ dueDate: null })}
                                className="rounded-lg p-1.5 text-[var(--color-muted-foreground)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Исполнители */}
                        <div className="px-4 py-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-[var(--color-muted-foreground)]">
                              Исполнители
                            </span>
                            {!canAssignAny && canEdit && (
                              <span className="text-[11px] text-[var(--color-subtle-foreground)]">
                                Участник назначает только себя
                              </span>
                            )}
                          </div>

                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {members.map((member) => {
                              const isAssigned = detail.assignees.some(
                                (a) => a.id === member.id
                              );
                              const canToggleThis =
                                canAssignAny ||
                                (canEdit && member.id === currentUserId);

                              if (!canToggleThis && !isAssigned) {
                                return null;
                              }

                              return (
                                <button
                                  key={member.id}
                                  type="button"
                                  disabled={!canToggleThis}
                                  onClick={() => {
                                    const currentIds = detail.assignees.map(
                                      (a) => a.id
                                    );
                                    const nextIds = isAssigned
                                      ? currentIds.filter(
                                          (id) => id !== member.id
                                        )
                                      : [...currentIds, member.id];
                                    void patchTask({ assigneeIds: nextIds });
                                  }}
                                  className={cn(
                                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                                    canToggleThis
                                      ? "cursor-pointer"
                                      : "cursor-default",
                                    isAssigned
                                      ? "border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] text-[var(--color-foreground)]"
                                      : "border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                                  )}
                                >
                                  <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[var(--color-surface-2)] text-[9px] font-semibold text-[var(--color-accent)]">
                                    {getInitials(member.name)}
                                  </span>
                                  <span>{member.name}</span>
                                  {isAssigned && (
                                    <Check className="h-3 w-3 text-[var(--color-accent)]" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Теги */}
                        <div className="px-4 py-3">
                          <span className="text-xs text-[var(--color-muted-foreground)]">
                            Теги
                          </span>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {tags.map((tag) => {
                              const selected = detail.tags.some(
                                (t) => t.id === tag.id
                              );
                              if (!canEdit && !selected) {
                                return null;
                              }
                              return (
                                <button
                                  key={tag.id}
                                  type="button"
                                  disabled={!canEdit}
                                  onClick={() => {
                                    const currentIds = detail.tags.map(
                                      (t) => t.id
                                    );
                                    const nextIds = selected
                                      ? currentIds.filter((id) => id !== tag.id)
                                      : [...currentIds, tag.id];
                                    void patchTask({ tagIds: nextIds });
                                  }}
                                  className={cn(
                                    "rounded-full transition-opacity",
                                    canEdit
                                      ? "cursor-pointer"
                                      : "cursor-default",
                                    selected
                                      ? "ring-1 ring-[var(--color-accent)]"
                                      : "opacity-55 hover:opacity-100"
                                  )}
                                >
                                  <TagBadge name={tag.name} color={tag.color} />
                                </button>
                              );
                            })}
                          </div>

                          {canEdit && (
                            <div className="mt-2.5 flex gap-2">
                              <input
                                type="text"
                                value={newTagName}
                                onChange={(e) => setNewTagName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void handleCreateTag();
                                  }
                                }}
                                placeholder="Новый тег..."
                                disabled={isCreatingTag}
                                className="h-7.5 w-44 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] px-2.5 text-xs text-[var(--color-foreground)] placeholder:text-[var(--color-subtle-foreground)] focus:border-[var(--color-accent)] focus:outline-none"
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={
                                  isCreatingTag || newTagName.trim().length === 0
                                }
                                onClick={() => void handleCreateTag()}
                                className="h-7.5 px-2 text-xs"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Создать
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Описание с безопасным Markdown */}
                      <section className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                            Описание
                          </h3>
                          {canEdit && !editingDescription && (
                            <button
                              type="button"
                              onClick={() => setEditingDescription(true)}
                              className="text-xs font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
                            >
                              Редактировать
                            </button>
                          )}
                        </div>

                        {editingDescription && canEdit ? (
                          <div className="space-y-2 rounded-xl border border-[var(--color-accent)] bg-[var(--color-column)] p-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2">
                              <div className="flex flex-wrap items-center gap-1">
                                {(
                                  [
                                    { kind: "bold", label: "Жирный", Icon: Bold },
                                    { kind: "italic", label: "Курсив", Icon: Italic },
                                    { kind: "list", label: "Маркированный список", Icon: List },
                                    { kind: "checklist", label: "Чек-лист", Icon: ListTodo },
                                    { kind: "code", label: "Код", Icon: Code },
                                    { kind: "link", label: "Ссылка", Icon: Link2 },
                                  ] as const
                                ).map(({ kind, label, Icon }) => (
                                  <button
                                    key={kind}
                                    type="button"
                                    disabled={descriptionPreviewMode}
                                    title={label}
                                    aria-label={label}
                                    onClick={() => applyMarkdownFormat(kind)}
                                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] disabled:pointer-events-none disabled:opacity-40"
                                  >
                                    <Icon className="h-3.5 w-3.5" />
                                  </button>
                                ))}
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  setDescriptionPreviewMode((prev) => !prev)
                                }
                                className="cursor-pointer rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-secondary-foreground)] transition-colors hover:border-[var(--color-border-strong)] hover:text-[var(--color-foreground)]"
                              >
                                {descriptionPreviewMode
                                  ? "Редактор"
                                  : "Предпросмотр"}
                              </button>
                            </div>

                            {descriptionPreviewMode ? (
                              <div className="min-h-[120px] rounded-lg bg-[var(--color-surface-1)]/60 p-2.5 text-xs leading-relaxed text-[var(--color-secondary-foreground)]">
                                {descriptionDraft.trim() ? (
                                  <div className="space-y-2 [&_a]:text-[var(--color-accent)] [&_a]:underline [&_code]:rounded [&_code]:bg-[var(--color-surface-2)] [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5">
                                    <Markdown
                                      skipHtml
                                      urlTransform={safeMarkdownUrl}
                                    >
                                      {descriptionDraft}
                                    </Markdown>
                                  </div>
                                ) : (
                                  <span className="text-[var(--color-subtle-foreground)]">
                                    Предпросмотр пуст
                                  </span>
                                )}
                              </div>
                            ) : (
                              <textarea
                                ref={descriptionTextareaRef}
                                rows={5}
                                autoFocus
                                value={descriptionDraft}
                                onChange={(e) =>
                                  setDescriptionDraft(e.target.value)
                                }
                                placeholder="Подробности задачи (поддерживается Markdown: **жирный**, списки, `код` и ссылки)..."
                                className="w-full resize-y bg-transparent p-1 text-xs leading-relaxed text-[var(--color-foreground)] placeholder:text-[var(--color-subtle-foreground)] focus:outline-none"
                              />
                            )}

                            <div className="flex justify-end gap-2 pt-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setDescriptionDraft(detail.description ?? "");
                                  setDescriptionPreviewMode(false);
                                  setEditingDescription(false);
                                }}
                              >
                                Отмена
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => void handleSaveDescription()}
                              >
                                Сохранить
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div
                            onClick={() => {
                              if (canEdit) setEditingDescription(true);
                            }}
                            className={cn(
                              "rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] p-3.5 text-xs leading-relaxed text-[var(--color-secondary-foreground)]",
                              canEdit &&
                                "cursor-text transition-colors hover:border-[var(--color-border-strong)]"
                            )}
                          >
                            {detail.description ? (
                              <div className="space-y-2 [&_a]:text-[var(--color-accent)] [&_a]:underline [&_code]:rounded [&_code]:bg-[var(--color-surface-2)] [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5">
                                <Markdown
                                  skipHtml
                                  urlTransform={safeMarkdownUrl}
                                >
                                  {detail.description}
                                </Markdown>
                              </div>
                            ) : (
                              <span className="text-[var(--color-subtle-foreground)]">
                                {canEdit
                                  ? "Нажмите, чтобы добавить описание задачи..."
                                  : "Описание отсутствует"}
                              </span>
                            )}
                          </div>
                        )}
                      </section>

                      {/* Подзадачи */}
                      <SubtasksSection
                        taskId={detail.id}
                        taskTitle={detail.title}
                        taskDescription={detail.description}
                        subtasks={detail.subtasks}
                        canEdit={canEdit}
                        onSubtasksChange={(
                          nextSubtasks: SubtaskDto[],
                          counts
                        ) => {
                          queryClient.setQueryData<TaskDetailDto>(
                            ["task-detail", detail.id],
                            (prev) =>
                              prev ? { ...prev, subtasks: nextSubtasks } : prev
                          );
                          updateBoardCardPartial((prev) => ({
                            ...prev,
                            subtaskTotal: counts.subtaskTotal,
                            subtaskCompleted: counts.subtaskCompleted,
                          }));
                        }}
                        onRefreshActivity={refreshDetail}
                      />

                      {/* Вложения и ссылки */}
                      <AttachmentsSection
                        taskId={detail.id}
                        attachments={detail.attachments}
                        currentUserId={currentUserId}
                        currentRole={currentRole}
                        canCreate={canEdit}
                        onAttachmentsChange={(nextList, nextCount) => {
                          queryClient.setQueryData<TaskDetailDto>(
                            ["task-detail", detail.id],
                            (prev) =>
                              prev ? { ...prev, attachments: nextList } : prev
                          );
                          updateBoardCardPartial((prev) => ({
                            ...prev,
                            attachmentCount: nextCount,
                          }));
                        }}
                        onCoverChange={(coverUrl, coverAttachmentId) => {
                          queryClient.setQueryData<TaskDetailDto>(
                            ["task-detail", detail.id],
                            (prev) =>
                              prev
                                ? { ...prev, coverUrl, coverAttachmentId }
                                : prev
                          );
                          updateBoardCardPartial((prev) => ({
                            ...prev,
                            coverUrl,
                          }));
                        }}
                        onRefreshActivity={refreshDetail}
                      />

                      {/* Комментарии и @упоминания */}
                      <CommentsSection
                        taskId={detail.id}
                        comments={detail.comments}
                        members={members}
                        currentUserId={currentUserId}
                        currentRole={currentRole}
                        canComment={canEdit}
                        onCommentsChange={(
                          nextComments: CommentDto[],
                          nextCount
                        ) => {
                          queryClient.setQueryData<TaskDetailDto>(
                            ["task-detail", detail.id],
                            (prev) =>
                              prev ? { ...prev, comments: nextComments } : prev
                          );
                          updateBoardCardPartial((prev) => ({
                            ...prev,
                            commentCount: nextCount,
                          }));
                        }}
                        onRefreshActivity={refreshDetail}
                      />
                    </>
                  )}
                </div>
              )}
            </div>
          </motion.aside>

          {/* Подтверждение удаления задачи */}
          <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Удалить задачу?</DialogTitle>
                <DialogDescription>
                  Задача {detail ? `${projectKey}-${detail.number}` : ""} и все её
                  подзадачи, комментарии и вложения будут удалены безвозвратно.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDeleteConfirmOpen(false)}
                  disabled={isDeletingTask}
                >
                  Отмена
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={isDeletingTask}
                  onClick={() => void handleDeleteTask()}
                >
                  {isDeletingTask ? "Удаление..." : "Удалить задачу"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </AnimatePresence>
  );
}
