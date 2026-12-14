"use client";

import type { TaskPriority } from "@prisma/client";
import { AlertTriangle, RotateCcw, Search, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  countActiveBoardFilters,
  hasActiveBoardFilters,
  type BoardFilterState,
} from "@/lib/board/filters";
import type { BoardMemberDto, BoardTagDto } from "@/types/board";

export { countActiveBoardFilters, hasActiveBoardFilters, type BoardFilterState };

export function BoardFilters({
  filters,
  onChange,
  onReset,
  members,
  tags,
  totalVisible,
  totalAll,
}: {
  filters: BoardFilterState;
  onChange: (next: BoardFilterState) => void;
  onReset: () => void;
  members: ReadonlyArray<BoardMemberDto>;
  tags: ReadonlyArray<BoardTagDto>;
  totalVisible: number;
  totalAll: number;
}) {
  const activeCount = countActiveBoardFilters(filters);
  const isFiltered = activeCount > 0;

  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-column)]/85 p-2">
      <div className="flex flex-wrap items-center gap-2">
        {/* Живой поиск */}
        <div className="relative min-w-[190px] flex-1 sm:max-w-[230px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-subtle-foreground)]" />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Фильтр по названию или ключу..."
            aria-label="Фильтр по названию или ключу задачи"
            className="h-8 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] pl-8 pr-2.5 text-xs text-[var(--color-foreground)] placeholder:text-[var(--color-subtle-foreground)] transition-colors hover:border-[var(--color-border-strong)] focus:border-[var(--color-accent)] focus:outline-none"
          />
        </div>

        {/* Исполнитель */}
        <Select
          value={filters.assigneeId}
          onValueChange={(value) => onChange({ ...filters, assigneeId: value })}
        >
          <SelectTrigger className="h-8 w-[156px] rounded-lg text-xs">
            <SelectValue placeholder="Исполнитель" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Все исполнители</SelectItem>
            <SelectItem value="UNASSIGNED">Без исполнителя</SelectItem>
            {members.map((member) => (
              <SelectItem key={member.id} value={member.id}>
                {member.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Приоритет */}
        <Select
          value={filters.priority}
          onValueChange={(value) =>
            onChange({
              ...filters,
              priority: value as TaskPriority | "ALL",
            })
          }
        >
          <SelectTrigger className="h-8 w-[144px] rounded-lg text-xs">
            <SelectValue placeholder="Приоритет" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Все приоритеты</SelectItem>
            <SelectItem value="CRITICAL">Критический</SelectItem>
            <SelectItem value="HIGH">Высокий</SelectItem>
            <SelectItem value="MEDIUM">Средний</SelectItem>
            <SelectItem value="LOW">Низкий</SelectItem>
          </SelectContent>
        </Select>

        {/* Тег */}
        <Select
          value={filters.tagId}
          onValueChange={(value) => onChange({ ...filters, tagId: value })}
        >
          <SelectTrigger className="h-8 w-[138px] rounded-lg text-xs">
            <SelectValue placeholder="Тег" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Все теги</SelectItem>
            {tags.map((tag) => (
              <SelectItem key={tag.id} value={tag.id}>
                <span className="inline-flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: tag.color }}
                  />
                  {tag.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Тогглы: Только просроченные и Мои задачи */}
        <button
          type="button"
          onClick={() =>
            onChange({ ...filters, onlyOverdue: !filters.onlyOverdue })
          }
          aria-pressed={filters.onlyOverdue}
          className={cn(
            "tactile-press inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors cursor-pointer",
            filters.onlyOverdue
              ? "border-[var(--color-priority-critical-border)] bg-[var(--color-priority-critical-bg)] text-[var(--color-priority-critical-text)]"
              : "border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-secondary-foreground)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-foreground)]"
          )}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          Просроченные
        </button>

        <button
          type="button"
          onClick={() => onChange({ ...filters, onlyMine: !filters.onlyMine })}
          aria-pressed={filters.onlyMine}
          className={cn(
            "tactile-press inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors cursor-pointer",
            filters.onlyMine
              ? "border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] text-[var(--color-foreground)]"
              : "border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-secondary-foreground)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-foreground)]"
          )}
        >
          <UserCheck className="h-3.5 w-3.5" />
          Мои задачи
        </button>

        {isFiltered && (
          <div className="ml-auto flex items-center gap-2">
            <span
              title="При активных фильтрах изменение порядка перетаскиванием временно недоступно"
              className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-1)] px-2.5 py-0.5 text-[11px] text-[var(--color-muted-foreground)] tabular-nums"
            >
              <strong className="text-[var(--color-foreground)]">
                {totalVisible}
              </strong>{" "}
              / {totalAll}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="h-8 gap-1.5 rounded-full px-2.5 text-xs text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Сбросить
              <span className="rounded-full bg-[var(--color-surface-2)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-foreground)] tabular-nums">
                {activeCount}
              </span>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
