"use client";

import type { WorkspaceRole } from "@prisma/client";
import {
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Paperclip,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createMutationHeaders } from "@/lib/realtime-client";
import {
  DEFAULT_MAX_UPLOAD_MB,
  formatFileSize,
} from "@/lib/storage/validation";
import { cn } from "@/lib/utils";
import type { AttachmentDto } from "@/types/board";

export function AttachmentsSection({
  taskId,
  attachments,
  currentUserId,
  currentRole,
  canCreate,
  onAttachmentsChange,
  onCoverChange,
  onRefreshActivity,
}: {
  taskId: string;
  attachments: AttachmentDto[];
  currentUserId: string;
  currentRole: WorkspaceRole;
  canCreate: boolean;
  onAttachmentsChange: (next: AttachmentDto[], nextCount: number) => void;
  onCoverChange: (coverUrl: string | null, coverAttachmentId: string | null) => void;
  onRefreshActivity: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkName, setLinkName] = useState("");
  const [isSavingLink, setIsSavingLink] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  function canDeleteAttachment(att: AttachmentDto): boolean {
    if (currentRole === "ADMIN" || currentRole === "MANAGER") {
      return true;
    }
    return currentRole === "MEMBER" && att.uploader.id === currentUserId;
  }

  async function uploadFile(file: File) {
    if (!canCreate) return;
    if (file.size === 0) {
      toast.error("Нельзя загрузить пустой файл");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    const maxBytes = DEFAULT_MAX_UPLOAD_MB * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(
        `Размер файла превышает допустимый предел (${DEFAULT_MAX_UPLOAD_MB} МБ)`
      );
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`/api/tasks/${taskId}/attachments`, {
        method: "POST",
        headers: createMutationHeaders(),
        body: formData,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: {
          attachment: AttachmentDto;
          attachmentCount: number;
        };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(payload.error?.message ?? "Не удалось загрузить файл");
        return;
      }

      const next = [payload.data.attachment, ...attachments];
      onAttachmentsChange(next, payload.data.attachmentCount);
      toast.success(`Файл «${payload.data.attachment.name}» прикреплён`);
      onRefreshActivity();
    } catch {
      toast.error("Сетевая ошибка при загрузке файла");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDraggingOver(false);
    if (!canCreate) return;
    const file = event.dataTransfer.files[0];
    if (file) {
      void uploadFile(file);
    }
  }

  async function handleAddLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate || !linkUrl.trim()) return;

    setIsSavingLink(true);
    try {
      const response = await fetch(`/api/tasks/${taskId}/attachments`, {
        method: "POST",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          type: "LINK",
          url: linkUrl.trim(),
          name: linkName.trim() || undefined,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: {
          attachment: AttachmentDto;
          attachmentCount: number;
        };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(payload.error?.message ?? "Не удалось добавить ссылку");
        return;
      }

      const next = [payload.data.attachment, ...attachments];
      onAttachmentsChange(next, payload.data.attachmentCount);
      setLinkUrl("");
      setLinkName("");
      setShowLinkForm(false);
      toast.success("Ссылка прикреплена к задаче");
      onRefreshActivity();
    } catch {
      toast.error("Сетевая ошибка при сохранении ссылки");
    } finally {
      setIsSavingLink(false);
    }
  }

  async function handleToggleCover(att: AttachmentDto) {
    if (!canCreate) return;
    setBusyId(att.id);
    try {
      const response = await fetch(`/api/attachments/${att.id}/cover`, {
        method: "PATCH",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ active: !att.isCover }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: {
          coverAttachmentId: string | null;
          coverUrl: string | null;
        };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(payload.error?.message ?? "Не удалось обновить обложку");
        return;
      }

      const nextCoverId = payload.data.coverAttachmentId;
      const nextList = attachments.map((item) => ({
        ...item,
        isCover: item.id === nextCoverId,
      }));
      onAttachmentsChange(nextList, nextList.length);
      onCoverChange(payload.data.coverUrl, nextCoverId);
      toast.success(
        nextCoverId ? "Изображение установлено обложкой" : "Обложка снята"
      );
      onRefreshActivity();
    } catch {
      toast.error("Сетевая ошибка при обновлении обложки");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(att: AttachmentDto) {
    setBusyId(att.id);
    try {
      const response = await fetch(`/api/attachments/${att.id}`, {
        method: "DELETE",
        headers: createMutationHeaders(),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: {
          attachmentCount: number;
          coverCleared: boolean;
        };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(payload.error?.message ?? "Не удалось удалить вложение");
        return;
      }

      const nextList = attachments.filter((item) => item.id !== att.id);
      onAttachmentsChange(nextList, payload.data.attachmentCount);
      if (payload.data.coverCleared) {
        onCoverChange(null, null);
      }
      toast.success("Вложение удалено");
      onRefreshActivity();
    } catch {
      toast.error("Сетевая ошибка при удалении вложения");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-3 border-t border-[var(--color-border)] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
          <Paperclip className="h-3.5 w-3.5" />
          Вложения и ссылки
          <span className="font-mono text-[11px] text-[var(--color-subtle-foreground)] tabular-nums">
            ({attachments.length})
          </span>
        </h3>

        {canCreate && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowLinkForm((prev) => !prev)}
              className="h-7 px-2.5 text-xs"
            >
              <Link2 className="h-3.5 w-3.5" />
              Добавить ссылку
            </Button>
          </div>
        )}
      </div>

      {canCreate && showLinkForm && (
        <form
          onSubmit={(e) => void handleAddLink(e)}
          className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] p-3"
        >
          <input
            type="url"
            required
            placeholder="https://..."
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            disabled={isSavingLink}
            className="h-8.5 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] px-2.5 text-xs text-[var(--color-foreground)] placeholder:text-[var(--color-subtle-foreground)] focus:border-[var(--color-accent)] focus:outline-none"
          />
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Название ссылки (необязательно)"
              value={linkName}
              onChange={(e) => setLinkName(e.target.value)}
              disabled={isSavingLink}
              className="h-8.5 flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] px-2.5 text-xs text-[var(--color-foreground)] placeholder:text-[var(--color-subtle-foreground)] focus:border-[var(--color-accent)] focus:outline-none"
            />
            <Button
              type="submit"
              size="sm"
              disabled={isSavingLink || !linkUrl.trim()}
              className="h-8.5 px-3 text-xs"
            >
              {isSavingLink ? "Сохранение..." : "Сохранить"}
            </Button>
          </div>
        </form>
      )}

      {canCreate && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingOver(true);
          }}
          onDragLeave={() => setIsDraggingOver(false)}
          onDrop={handleDrop}
          className={cn(
            "flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-4 text-center transition-colors",
            isDraggingOver
              ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
              : "border-[var(--color-border-strong)] bg-[var(--color-column)]/70"
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.csv,.docx,.xlsx"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void uploadFile(file);
              }
            }}
          />
          {isUploading ? (
            <div className="flex items-center gap-2 text-xs text-[var(--color-secondary-foreground)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--color-accent)]" />
              Загрузка файла...
            </div>
          ) : (
            <>
              <UploadCloud className="h-5 w-5 text-[var(--color-accent)]" />
              <p className="mt-1.5 text-xs text-[var(--color-secondary-foreground)]">
                Перетащите файл сюда или{" "}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="font-medium text-[var(--color-accent)] underline-offset-2 hover:underline cursor-pointer"
                >
                  выберите с диска
                </button>
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--color-subtle-foreground)]">
                PNG, JPEG, WEBP, PDF, TXT, CSV, DOCX, XLSX до 10 МБ
              </p>
            </>
          )}
        </div>
      )}

      {attachments.length > 0 && (
        <div className="space-y-2">
          {attachments.map((att) => {
            const isBusy = busyId === att.id;
            const deletable = canDeleteAttachment(att);

            return (
              <div
                key={att.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] p-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {att.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- превью защищено сессией через /api/attachments/...
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="h-11 w-14 shrink-0 rounded-lg border border-[var(--color-border)] object-cover"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-accent)]">
                      {att.type === "LINK" ? (
                        <Link2 className="h-4 w-4" />
                      ) : (
                        <FileText className="h-4 w-4" />
                      )}
                    </span>
                  )}

                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[var(--color-foreground)]">
                      {att.name}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                      {att.type === "LINK"
                        ? att.domain ?? "Внешняя ссылка"
                        : `${formatFileSize(att.sizeBytes)} • ${att.uploader.name}`}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {canCreate && att.previewUrl && (
                    <Button
                      type="button"
                      size="sm"
                      variant={att.isCover ? "default" : "outline"}
                      disabled={isBusy}
                      onClick={() => void handleToggleCover(att)}
                      className="h-7 px-2 text-[11px]"
                    >
                      <ImageIcon className="h-3 w-3" />
                      {att.isCover ? "Обложка" : "Сделать обложкой"}
                    </Button>
                  )}

                  {att.type === "FILE" && att.downloadUrl && (
                    <a
                      href={att.downloadUrl}
                      aria-label={`Скачать ${att.name}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)]"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  )}

                  {att.type === "LINK" && att.url && (
                    <a
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Открыть ${att.name}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}

                  {deletable && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(att)}
                      aria-label={`Удалить ${att.name}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-[var(--color-priority-critical-text)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
