import type { ActivityAction } from "@prisma/client";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { History } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { getInitials } from "@/lib/utils";
import type { ActivityLogDto } from "@/types/board";

const PRIORITY_RU: Record<string, string> = {
  CRITICAL: "Критический",
  HIGH: "Высокий",
  MEDIUM: "Средний",
  LOW: "Низкий",
};

function strMeta(
  metadata: Record<string, unknown>,
  key: string
): string | null {
  const value = metadata[key];
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function formatActivityText(
  action: ActivityAction,
  metadata: Record<string, unknown>
): string {
  switch (action) {
    case "TASK_CREATED": {
      const col = strMeta(metadata, "columnName");
      return col ? `создал(а) задачу в колонке «${col}»` : "создал(а) задачу";
    }
    case "TASK_UPDATED": {
      const field = strMeta(metadata, "field");
      if (field === "title") {
        const to = strMeta(metadata, "to");
        return to ? `изменил(а) заголовок на «${to}»` : "обновил(а) заголовок";
      }
      if (field === "description") {
        return "обновил(а) описание задачи";
      }
      return "обновил(а) параметры задачи";
    }
    case "TASK_MOVED": {
      const from = strMeta(metadata, "fromColumn");
      const to = strMeta(metadata, "toColumn");
      return from && to
        ? `переместил(а) задачу из «${from}» в «${to}»`
        : "переместил(а) задачу в другую колонку";
    }
    case "TASK_COMPLETED": {
      const to = strMeta(metadata, "toColumn");
      return to
        ? `завершил(а) задачу (перенос в «${to}»)`
        : "отметил(а) задачу выполненной";
    }
    case "TASK_REOPENED": {
      const to = strMeta(metadata, "toColumn");
      return to
        ? `вернул(а) задачу в работу («${to}»)`
        : "возобновил(а) работу над задачей";
    }
    case "TASK_DELETED":
      return "удалил(а) задачу";
    case "PRIORITY_CHANGED": {
      const from = strMeta(metadata, "from");
      const to = strMeta(metadata, "to");
      const fromRu = from ? PRIORITY_RU[from] ?? from : "";
      const toRu = to ? PRIORITY_RU[to] ?? to : "";
      return fromRu && toRu
        ? `изменил(а) приоритет: ${fromRu} → ${toRu}`
        : "изменил(а) приоритет задачи";
    }
    case "DUE_DATE_CHANGED": {
      const to = strMeta(metadata, "to");
      if (!to) {
        return "сбросил(а) дедлайн задачи";
      }
      const parsed = new Date(to);
      if (Number.isNaN(parsed.getTime())) {
        return "обновил(а) дедлайн";
      }
      return `установил(а) дедлайн на ${format(parsed, "d MMMM yyyy", {
        locale: ru,
      })}`;
    }
    case "ASSIGNEE_ADDED": {
      const name = strMeta(metadata, "assignee");
      return name
        ? `назначил(а) исполнителя: ${name}`
        : "добавил(а) исполнителя";
    }
    case "ASSIGNEE_REMOVED": {
      const name = strMeta(metadata, "assignee");
      return name ? `снял(а) исполнителя: ${name}` : "убрал(а) исполнителя";
    }
    case "TAG_ADDED": {
      const tag = strMeta(metadata, "tagName");
      return tag ? `добавил(а) тег «${tag}»` : "добавил(а) тег";
    }
    case "TAG_REMOVED": {
      const tag = strMeta(metadata, "tagName");
      return tag ? `снял(а) тег «${tag}»` : "удалил(а) тег";
    }
    case "SUBTASK_CREATED": {
      const title = strMeta(metadata, "title");
      return title ? `добавил(а) подзадачу «${title}»` : "добавил(а) подзадачу";
    }
    case "SUBTASK_TOGGLED": {
      const title = strMeta(metadata, "title");
      const done = metadata.isCompleted === true;
      if (title) {
        return done
          ? `выполнил(а) подзадачу «${title}»`
          : `снял(а) отметку с подзадачи «${title}»`;
      }
      return "обновил(а) статус подзадачи";
    }
    case "SUBTASK_DELETED": {
      const title = strMeta(metadata, "title");
      return title ? `удалил(а) подзадачу «${title}»` : "удалил(а) подзадачу";
    }
    case "COMMENT_ADDED":
      return "оставил(а) комментарий";
    case "ATTACHMENT_ADDED": {
      const name = strMeta(metadata, "name");
      return name ? `прикрепил(а) «${name}»` : "добавил(а) вложение";
    }
    case "ATTACHMENT_REMOVED": {
      const name = strMeta(metadata, "name");
      return name ? `удалил(а) вложение «${name}»` : "удалил(а) вложение";
    }
    case "COVER_UPDATED": {
      const cover = strMeta(metadata, "coverUrl");
      return cover ? "обновил(а) обложку карточки" : "удалил(а) обложку карточки";
    }
  }
}

export function ActivitySection({
  activities,
}: {
  activities: ReadonlyArray<ActivityLogDto>;
}) {
  if (activities.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="История пока пуста"
        description="Все изменения статуса, приоритета, подзадач и комментариев будут фиксироваться здесь"
      />
    );
  }

  return (
    <ol className="divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-column)]">
      {activities.map((item) => (
        <li key={item.id} className="flex items-start gap-3 px-4 py-3 text-xs">
          <span className="mt-0.5 flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-2)] text-[10px] font-semibold text-[var(--color-accent)]">
            {getInitials(item.actor.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="leading-relaxed text-[var(--color-secondary-foreground)]">
              <strong className="font-semibold text-[var(--color-foreground)]">
                {item.actor.name}
              </strong>{" "}
              {formatActivityText(item.action, item.metadata)}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--color-subtle-foreground)] tabular-nums">
              {format(new Date(item.createdAt), "d MMM yyyy, HH:mm", {
                locale: ru,
              })}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
