"use client";

import type { WorkspaceRole } from "@prisma/client";
import { formatDistanceToNow } from "date-fns";
import { ru } from "date-fns/locale";
import { Loader2, MessageSquare, Pencil, Send, Trash2 } from "lucide-react";
import { useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createMutationHeaders } from "@/lib/realtime-client";
import { cn, getInitials } from "@/lib/utils";
import type { BoardMemberDto, CommentDto } from "@/types/board";

function renderBodyWithMentions(
  body: string,
  knownUsernames: ReadonlySet<string>
): ReactNode {
  const parts = body.split(/(@[a-zA-Z0-9_]{2,32})/g);
  return parts.map((part, index) => {
    if (part.startsWith("@")) {
      const uname = part.slice(1).toLowerCase();
      if (knownUsernames.has(uname)) {
        return (
          <span
            key={index}
            className="rounded-md bg-[var(--color-accent-soft)] px-1 py-0.5 font-medium text-[var(--color-accent)]"
          >
            {part}
          </span>
        );
      }
    }
    return <span key={index}>{part}</span>;
  });
}

export function CommentsSection({
  taskId,
  comments,
  members,
  currentUserId,
  currentRole,
  canComment,
  onCommentsChange,
  onRefreshActivity,
}: {
  taskId: string;
  comments: CommentDto[];
  members: ReadonlyArray<BoardMemberDto>;
  currentUserId: string;
  currentRole: WorkspaceRole;
  canComment: boolean;
  onCommentsChange: (nextComments: CommentDto[], nextCount: number) => void;
  onRefreshActivity: () => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [body, setBody] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mentionRange, setMentionRange] = useState<{
    start: number;
    end: number;
    query: string;
  } | null>(null);
  const [activeMentionIndex, setActiveMentionIndex] = useState(0);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const knownUsernames = new Set(members.map((m) => m.username.toLowerCase()));

  const filteredMentions = mentionRange
    ? members
        .filter((member) => {
          const q = mentionRange.query.toLowerCase();
          return (
            member.username.toLowerCase().includes(q) ||
            member.name.toLowerCase().includes(q)
          );
        })
        .slice(0, 6)
    : [];

  function detectMentionTrigger(text: string, cursorPos: number) {
    const prefix = text.slice(0, cursorPos);
    const match = prefix.match(/(?:^|[\s(])@([a-zA-Z0-9_]*)$/);
    if (!match) {
      setMentionRange(null);
      return;
    }

    const query = match[1] ?? "";
    const start = cursorPos - query.length - 1;
    setMentionRange({ start, end: cursorPos, query });
    setActiveMentionIndex(0);
  }

  function insertMention(member: BoardMemberDto) {
    if (!mentionRange) return;
    const before = body.slice(0, mentionRange.start);
    const after = body.slice(mentionRange.end);
    const inserted = `@${member.username} `;
    const nextValue = `${before}${inserted}${after}`;
    setBody(nextValue);
    setMentionRange(null);

    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        const pos = before.length + inserted.length;
        el.focus();
        el.setSelectionRange(pos, pos);
      }
    });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (mentionRange && filteredMentions.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveMentionIndex((prev) => (prev + 1) % filteredMentions.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveMentionIndex((prev) =>
          prev === 0 ? filteredMentions.length - 1 : prev - 1
        );
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        const chosen = filteredMentions[activeMentionIndex];
        if (chosen) {
          insertMention(chosen);
        }
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setMentionRange(null);
        return;
      }
    }

    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canComment || !body.trim()) return;

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/tasks/${taskId}/comments`, {
        method: "POST",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ body: body.trim() }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: { comment: CommentDto; commentCount: number };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(payload.error?.message ?? "Не удалось отправить комментарий");
        return;
      }

      onCommentsChange(
        [...comments, payload.data.comment],
        payload.data.commentCount
      );
      setBody("");
      setMentionRange(null);
      onRefreshActivity();
    } catch {
      toast.error("Сетевая ошибка при отправке комментария");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSaveEdit(commentId: string) {
    const trimmed = editDraft.trim();
    if (!trimmed) return;

    setBusyId(commentId);
    try {
      const response = await fetch(`/api/comments/${commentId}`, {
        method: "PATCH",
        headers: createMutationHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ body: trimmed }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: CommentDto;
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(payload.error?.message ?? "Не удалось сохранить комментарий");
        return;
      }

      onCommentsChange(
        comments.map((c) => (c.id === commentId ? payload.data! : c)),
        comments.length
      );
      setEditingId(null);
    } catch {
      toast.error("Сетевая ошибка при редактировании");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(commentId: string) {
    setBusyId(commentId);
    try {
      const response = await fetch(`/api/comments/${commentId}`, {
        method: "DELETE",
        headers: createMutationHeaders(),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        data?: { commentCount: number };
        error?: { message?: string };
      };

      if (!response.ok || !payload.data) {
        toast.error(payload.error?.message ?? "Не удалось удалить комментарий");
        return;
      }

      onCommentsChange(
        comments.filter((c) => c.id !== commentId),
        payload.data.commentCount
      );
    } catch {
      toast.error("Сетевая ошибка при удалении комментария");
    } finally {
      setBusyId(null);
    }
  }

  function canModerate(comment: CommentDto): boolean {
    if (currentRole === "ADMIN" || currentRole === "MANAGER") {
      return true;
    }
    return currentRole === "MEMBER" && comment.author.id === currentUserId;
  }

  return (
    <section className="space-y-4 border-t border-[var(--color-border)] pt-5">
      <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
        <MessageSquare className="h-3.5 w-3.5" />
        Комментарии
        <span className="font-mono text-[11px] text-[var(--color-subtle-foreground)] tabular-nums">
          ({comments.length})
        </span>
      </h3>

      {comments.length === 0 ? (
        <p className="text-xs text-[var(--color-subtle-foreground)]">
          Пока нет комментариев. Используйте @ для упоминания коллеги.
        </p>
      ) : (
        <div className="space-y-3">
          {comments.map((comment) => {
            const isAuthor = comment.author.id === currentUserId;
            const canDelete = canModerate(comment);
            const isEditing = editingId === comment.id;

            return (
              <div
                key={comment.id}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-2)] text-[10px] font-semibold text-[var(--color-accent)]">
                      {getInitials(comment.author.name)}
                    </span>
                    <div>
                      <span className="text-xs font-semibold text-[var(--color-foreground)]">
                        {comment.author.name}
                      </span>
                      <span className="ml-1.5 font-mono text-[10px] text-[var(--color-subtle-foreground)]">
                        @{comment.author.username}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-[var(--color-subtle-foreground)] tabular-nums">
                      {formatDistanceToNow(new Date(comment.createdAt), {
                        addSuffix: true,
                        locale: ru,
                      })}
                    </span>
                    {isAuthor && canComment && !isEditing && (
                      <button
                        type="button"
                        aria-label="Редактировать комментарий"
                        onClick={() => {
                          setEditingId(comment.id);
                          setEditDraft(comment.body);
                        }}
                        className="rounded p-1 text-[var(--color-muted-foreground)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    )}
                    {canDelete && !isEditing && (
                      <button
                        type="button"
                        aria-label="Удалить комментарий"
                        disabled={busyId === comment.id}
                        onClick={() => void handleDelete(comment.id)}
                        className="rounded p-1 text-[var(--color-muted-foreground)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-priority-critical-text)] cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-2.5 space-y-2">
                    <textarea
                      rows={2}
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      className="w-full rounded-lg border border-[var(--color-accent)] bg-[var(--color-surface-1)] p-2 text-xs text-[var(--color-foreground)] focus:outline-none"
                    />
                    <div className="flex justify-end gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingId(null)}
                        className="h-7 px-2.5 text-xs"
                      >
                        Отмена
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={busyId === comment.id || !editDraft.trim()}
                        onClick={() => void handleSaveEdit(comment.id)}
                        className="h-7 px-2.5 text-xs"
                      >
                        Сохранить
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[var(--color-secondary-foreground)]">
                    {renderBodyWithMentions(comment.body, knownUsernames)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {canComment ? (
        <form onSubmit={(e) => void handleSubmit(e)} className="relative space-y-2">
          {mentionRange && filteredMentions.length > 0 && (
            <div className="absolute bottom-full left-0 z-20 mb-2 w-72 overflow-hidden rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface-1)] p-1 shadow-[var(--shadow-panel)]">
              {filteredMentions.map((member, idx) => (
                <button
                  key={member.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    insertMention(member);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
                    idx === activeMentionIndex
                      ? "bg-[var(--color-surface-2)] text-[var(--color-foreground)]"
                      : "text-[var(--color-secondary-foreground)] hover:bg-[var(--color-surface-2)]"
                  )}
                >
                  <span className="truncate font-medium">{member.name}</span>
                  <span className="font-mono text-[11px] text-[var(--color-accent)]">
                    @{member.username}
                  </span>
                </button>
              ))}
            </div>
          )}

          <textarea
            ref={textareaRef}
            rows={3}
            value={body}
            onChange={(e) => {
              const nextVal = e.target.value;
              setBody(nextVal);
              detectMentionTrigger(
                nextVal,
                e.target.selectionStart ?? nextVal.length
              );
            }}
            onKeyDown={handleKeyDown}
            placeholder="Напишите комментарий... Введите @ чтобы упомянуть участника"
            disabled={isSubmitting}
            className="w-full resize-none rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] p-3 text-xs text-[var(--color-foreground)] placeholder:text-[var(--color-subtle-foreground)] focus:border-[var(--color-accent)] focus:outline-none"
          />

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--color-subtle-foreground)]">
              Ctrl + Enter для отправки
            </span>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting || body.trim().length === 0}
              className="h-8.5 px-3.5 text-xs"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Отправка...
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  Отправить
                </>
              )}
            </Button>
          </div>
        </form>
      ) : (
        <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] px-3 py-2.5 text-xs text-[var(--color-muted-foreground)]">
          В роли Наблюдатель добавление комментариев недоступно.
        </p>
      )}
    </section>
  );
}
