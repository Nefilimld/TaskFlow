"use client";

import type { NotificationType } from "@prisma/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { ru } from "date-fns/locale";
import {
  AlertTriangle,
  AtSign,
  Bell,
  CheckCheck,
  Clock,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AnimatedBackground } from "@/components/motion-primitives/animated-background";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeletons";
import { cn } from "@/lib/utils";

interface NotificationItemDto {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl: string;
  isRead: boolean;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    username: string;
  } | null;
}

interface NotificationsPayload {
  items: NotificationItemDto[];
  unreadCount: number;
}

function getNotificationStyle(type: NotificationType) {
  switch (type) {
    case "DEADLINE_OVERDUE":
      return {
        Icon: AlertTriangle,
        boxClass:
          "border-[var(--color-priority-critical-border)] bg-[var(--color-priority-critical-bg)] text-[var(--color-priority-critical-text)]",
      };
    case "DEADLINE_SOON":
      return {
        Icon: Clock,
        boxClass:
          "border-[var(--color-priority-high-border)] bg-[var(--color-priority-high-bg)] text-[var(--color-priority-high-text)]",
      };
    case "COMMENT_MENTION":
      return {
        Icon: AtSign,
        boxClass:
          "border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]",
      };
    case "TASK_ASSIGNED":
      return {
        Icon: UserPlus,
        boxClass:
          "border-[var(--color-priority-low-border)] bg-[var(--color-priority-low-bg)] text-[var(--color-priority-low-text)]",
      };
  }
}

export function NotificationsPopover({
  initialUnreadCount,
}: {
  initialUnreadCount: number;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [isCheckingDeadlines, setIsCheckingDeadlines] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const retryRef = useRef(0);

  const notificationsQuery = useQuery<NotificationsPayload>({
    queryKey: ["notifications", tab],
    queryFn: async () => {
      const response = await fetch(`/api/notifications?filter=${tab}&limit=30`);
      const payload = (await response.json().catch(() => ({}))) as {
        data?: NotificationsPayload;
        error?: { message?: string };
      };
      if (!response.ok || !payload.data) {
        throw new Error(
          payload.error?.message ?? "Не удалось загрузить уведомления"
        );
      }
      return payload.data;
    },
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    let disposed = false;
    let source: EventSource | null = null;
    let timer: number | null = null;

    const connect = () => {
      if (disposed) return;
      const es = new EventSource("/api/realtime/notifications");
      source = es;

      es.addEventListener("connected", () => {
        retryRef.current = 0;
      });

      const invalidate = () => {
        void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      };

      es.addEventListener("notification.created", invalidate);
      es.addEventListener("notification.read", invalidate);

      es.onerror = () => {
        if (disposed) return;
        es.close();
        source = null;
        const attempt = retryRef.current;
        retryRef.current = Math.min(attempt + 1, 6);
        const delay = Math.min(1000 * Math.pow(2, attempt), 20_000);
        timer = window.setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      disposed = true;
      source?.close();
      if (timer !== null) {
        window.clearTimeout(timer);
      }
    };
  }, [queryClient]);

  useEffect(() => {
    if (open) {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    }
  }, [open, queryClient]);

  const unreadCount = notificationsQuery.data?.unreadCount ?? initialUnreadCount;
  const items = notificationsQuery.data?.items ?? [];

  async function handleNotificationClick(item: NotificationItemDto) {
    if (!item.isRead) {
      queryClient.setQueryData<NotificationsPayload>(
        ["notifications", "all"],
        (prev) =>
          prev
            ? {
                items: prev.items.map((n) =>
                  n.id === item.id ? { ...n, isRead: true } : n
                ),
                unreadCount: Math.max(0, prev.unreadCount - 1),
              }
            : prev
      );
      queryClient.setQueryData<NotificationsPayload>(
        ["notifications", "unread"],
        (prev) =>
          prev
            ? {
                items: prev.items.filter((n) => n.id !== item.id),
                unreadCount: Math.max(0, prev.unreadCount - 1),
              }
            : prev
      );

      void fetch(`/api/notifications/${item.id}/read`, {
        method: "PATCH",
      }).then(() => {
        void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      });
    }

    setOpen(false);
    router.push(item.linkUrl);
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0) return;
    setIsMarkingAll(true);
    try {
      const response = await fetch("/api/notifications/read-all", {
        method: "POST",
      });
      if (!response.ok) {
        toast.error("Не удалось отметить уведомления прочитанными");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success("Все уведомления отмечены прочитанными");
    } catch {
      toast.error("Сетевая ошибка");
    } finally {
      setIsMarkingAll(false);
    }
  }

  async function handleCheckDeadlines() {
    setIsCheckingDeadlines(true);
    try {
      const response = await fetch("/api/notifications/check-deadlines", {
        method: "POST",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        data?: { createdCount: number };
      };
      if (!response.ok) {
        toast.error("Не удалось проверить сроки задач");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      const created = payload.data?.createdCount ?? 0;
      toast.success(
        created > 0
          ? `Найдены уведомления по срокам: ${created}`
          : "Новых уведомлений по дедлайнам нет"
      );
    } catch {
      toast.error("Сетевая ошибка при проверке дедлайнов");
    } finally {
      setIsCheckingDeadlines(false);
    }
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Уведомления"
          className="tactile-press relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-secondary-foreground)] transition-colors hover:border-[var(--color-border-strong)] hover:text-[var(--color-foreground)] cursor-pointer"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-accent)] px-1 text-[10px] font-bold text-[var(--color-accent-foreground)] tabular-nums">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        surface="workspace"
        className="w-[380px] max-w-[calc(100vw-2rem)] p-0"
      >
        {/* Шапка уведомлений */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] px-3.5 py-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[var(--color-foreground)]">
              Уведомления
            </span>
            {unreadCount > 0 && (
              <span className="rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--color-accent)] tabular-nums">
                {unreadCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={isCheckingDeadlines}
              onClick={() => void handleCheckDeadlines()}
              title="Проверить приближающиеся и просроченные дедлайны"
              aria-label="Проверить дедлайны"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--color-muted-foreground)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5",
                  isCheckingDeadlines && "animate-spin"
                )}
              />
            </button>

            <button
              type="button"
              disabled={isMarkingAll || unreadCount === 0}
              onClick={() => void handleMarkAllRead()}
              className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[var(--color-accent)] transition-colors hover:bg-[var(--color-surface-2)] disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Прочитать все
            </button>
          </div>
        </div>

        {/* Переключатель Все / Непрочитанные */}
        <div className="border-b border-[var(--color-border)] px-3.5 py-2">
          <div className="inline-flex w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-column)] p-1">
            <AnimatedBackground
              defaultValue={tab}
              onValueChange={(val) => {
                if (val === "all" || val === "unread") {
                  setTab(val);
                }
              }}
              className="rounded-lg border border-[var(--color-accent-border)] bg-[var(--color-surface-2)]"
            >
              <button
                type="button"
                data-id="all"
                className="flex-1 justify-center px-3 py-1 text-xs font-medium text-[var(--color-muted-foreground)] data-[checked=true]:text-[var(--color-foreground)] cursor-pointer"
              >
                Все
              </button>
              <button
                type="button"
                data-id="unread"
                className="flex-1 justify-center px-3 py-1 text-xs font-medium text-[var(--color-muted-foreground)] data-[checked=true]:text-[var(--color-foreground)] cursor-pointer"
              >
                Непрочитанные
              </button>
            </AnimatedBackground>
          </div>
        </div>

        {/* Список уведомлений */}
        <div className="max-h-[360px] overflow-y-auto divide-y divide-[var(--color-border)]">
          {notificationsQuery.isLoading ? (
            <div className="space-y-2.5 p-3.5">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="flex items-start gap-2.5">
                  <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-2/3" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : notificationsQuery.isError ? (
            <div className="p-4 text-center text-xs text-[var(--color-priority-critical-text)]">
              <p>Не удалось загрузить уведомления</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void notificationsQuery.refetch()}
                className="mt-2 h-7 text-xs"
              >
                Повторить
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <Bell className="mx-auto h-6 w-6 text-[var(--color-subtle-foreground)]" />
              <p className="mt-2 text-xs font-medium text-[var(--color-secondary-foreground)]">
                {tab === "unread"
                  ? "Нет непрочитанных уведомлений"
                  : "Уведомлений пока нет"}
              </p>
            </div>
          ) : (
            items.map((item) => {
              const style = getNotificationStyle(item.type);
              const Icon = style.Icon;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleNotificationClick(item)}
                  className={cn(
                    "flex w-full items-start gap-3 px-3.5 py-3 text-left transition-colors hover:bg-[var(--color-surface-2)]/70 cursor-pointer",
                    !item.isRead && "bg-[var(--color-accent-soft)]/35"
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
                      style.boxClass
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[var(--color-foreground)]">
                        {item.title}
                      </span>
                      {!item.isRead && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-[var(--color-accent-indicator)]"
                          aria-label="Непрочитано"
                        />
                      )}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-[var(--color-muted-foreground)]">
                      {item.message}
                    </span>
                    <span className="mt-1 block text-[11px] text-[var(--color-subtle-foreground)] tabular-nums">
                      {formatDistanceToNow(new Date(item.createdAt), {
                        addSuffix: true,
                        locale: ru,
                      })}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
