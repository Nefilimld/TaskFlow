"use client";

import {
  BarChart3,
  Calendar,
  Check,
  FolderKanban,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
} from "lucide-react";
import { useState } from "react";
import { AnimatedBackground } from "@/components/motion-primitives/animated-background";
import { BrandLogo } from "@/components/layout/brand-logo";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { cn } from "@/lib/utils";

interface PreviewTask {
  id: string;
  key: string;
  title: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  tag: string;
  due: string;
  comments: number;
  files: number;
  column: "todo" | "progress" | "done";
  assignees: readonly string[];
}

const PREVIEW_TASKS: ReadonlyArray<PreviewTask> = [
  {
    id: "1",
    key: "TF-104",
    title: "Обновить матрицу RBAC и фильтры доски",
    priority: "HIGH",
    tag: "Фронтенд",
    due: "Сегодня",
    comments: 4,
    files: 2,
    column: "progress",
    assignees: ["АМ", "МО"],
  },
  {
    id: "2",
    key: "TF-106",
    title: "Real-time события SSE с подавлением эха",
    priority: "CRITICAL",
    tag: "Бэкенд",
    due: "Завтра",
    comments: 6,
    files: 1,
    column: "progress",
    assignees: ["МО", "ДВ"],
  },
  {
    id: "3",
    key: "TF-108",
    title: "Недельный режим календаря дедлайнов",
    priority: "MEDIUM",
    tag: "UX",
    due: "18 дек",
    comments: 2,
    files: 0,
    column: "todo",
    assignees: ["АМ"],
  },
  {
    id: "4",
    key: "TF-101",
    title: "Настроить дизайн-токены Deep Navy",
    priority: "LOW",
    tag: "Дизайн",
    due: "Готово",
    comments: 3,
    files: 4,
    column: "done",
    assignees: ["ЕС", "АМ"],
  },
];

export function HeroPreview() {
  const [activeTab, setActiveTab] = useState<"board" | "analytics">("board");
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | "HIGH" | "CRITICAL">("ALL");
  const [checklistDone, setChecklistDone] = useState<boolean[]>([true, true, false]);

  const completedSubtasks = checklistDone.filter(Boolean).length;
  const filteredTasks = PREVIEW_TASKS.filter((task) => {
    if (priorityFilter === "ALL") {
      return true;
    }
    return task.priority === priorityFilter;
  });

  const columns: ReadonlyArray<{
    id: PreviewTask["column"];
    label: string;
    dot: string;
  }> = [
    { id: "todo", label: "К выполнению", dot: "#38BDF8" },
    { id: "progress", label: "В работе", dot: "#8B5CF6" },
    { id: "done", label: "Готово", dot: "#34D399" },
  ];

  function toggleChecklist(index: number) {
    setChecklistDone((prev) =>
      prev.map((item, idx) => (idx === index ? !item : item))
    );
  }

  return (
    <div
      id="preview"
      className="mt-8 rounded-[22px] border border-white/40 bg-white/20 p-2 shadow-[0_24px_60px_rgba(7,13,24,0.28)] backdrop-blur-md sm:p-3"
    >
      <div
        data-surface="workspace"
        data-theme-lock="dark"
        className="overflow-hidden rounded-[16px] border border-[#243B5C] bg-[#0A1424] text-[#F1F5F9]"
      >
        <div className="grid lg:grid-cols-[200px_1fr]">
          {/* Мини-сайдбар (скрыт на планшетах и узких экранах для простора колонок) */}
          <div className="hidden flex-col justify-between border-r border-[#1A2D47] bg-[#070D18] p-3.5 lg:flex">
            <div>
              <BrandLogo tone="dark" className="scale-90 origin-left" />

              <p className="mt-5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#627896]">
                Проекты
              </p>
              <div className="mt-2 space-y-1">
                <div className="relative flex items-center gap-2 rounded-lg bg-[linear-gradient(90deg,rgba(56,189,248,0.16)_0%,rgba(14,35,63,0)_100%)] px-2.5 py-2 text-xs font-medium text-[#F1F5F9]">
                  <span
                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[#38BDF8]"
                    aria-hidden="true"
                  />
                  <span className="h-2 w-2 rounded-full bg-[#38BDF8]" />
                  <span className="truncate">Запуск TaskFlow</span>
                </div>
                <div className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#8BA0BC]">
                  <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                  <span className="truncate">Мобильный UI</span>
                </div>
                <div className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#8BA0BC]">
                  <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                  <span className="truncate">Релиз Q4</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#1A2D47] bg-[#0D1829] p-2.5">
              <p className="text-[11px] font-medium text-[#CBD5E1]">
                FlowForge Studio
              </p>
              <p className="mt-0.5 text-[10px] text-[#627896] tabular-nums">
                5 участников • 27 задач
              </p>
            </div>
          </div>

          {/* Основная рабочая область превью */}
          <div className="min-w-0">
            {/* Верхняя полоса поиска и переключатель вкладок */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1A2D47] bg-[#0B192D]/90 px-4 py-3">
              <div className="flex items-center gap-2 border-b border-[#1F3554] pb-1 text-xs text-[#627896]">
                <Search className="h-3.5 w-3.5" />
                <span>Поиск задач и проектов</span>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-[#1A2D47] bg-[#0E1C31] p-0.5">
                  <AnimatedBackground
                    defaultValue={activeTab}
                    onValueChange={(value) => {
                      if (value === "board" || value === "analytics") {
                        setActiveTab(value);
                      }
                    }}
                    className="rounded-md bg-[#162B47] border-[#274267]"
                  >
                    <button
                      type="button"
                      data-id="board"
                      className="px-2.5 py-1 text-xs font-medium text-[#CBD5E1] data-[checked=true]:text-[#F1F5F9] cursor-pointer"
                    >
                      <FolderKanban className="h-3.5 w-3.5" />
                      Доска
                    </button>
                    <button
                      type="button"
                      data-id="analytics"
                      className="px-2.5 py-1 text-xs font-medium text-[#CBD5E1] data-[checked=true]:text-[#F1F5F9] cursor-pointer"
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                      Аналитика
                    </button>
                  </AnimatedBackground>
                </div>

                <span className="hidden items-center gap-1 rounded-lg bg-[#5FA6F9] px-2.5 py-1.5 text-xs font-semibold text-[#071221] sm:inline-flex">
                  <Plus className="h-3.5 w-3.5" />
                  Задача
                </span>
              </div>
            </div>

            {/* Панель быстрых фильтров */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A2D47] bg-[#091526]/80 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#F1F5F9]">
                  Запуск SaaS TaskFlow
                </span>
                <span className="font-mono text-[11px] text-[#627896]">TF</span>
              </div>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: "ALL", label: "Все" },
                    { id: "CRITICAL", label: "Критичные" },
                    { id: "HIGH", label: "Высокие" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPriorityFilter(item.id)}
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                      priorityFilter === item.id
                        ? "border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] text-[#F1F5F9]"
                        : "border-[#1A2D47] bg-[#12233B] text-[#8BA0BC] hover:text-[#F1F5F9]"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Содержимое превью: Доска или Аналитика */}
            {activeTab === "board" ? (
              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
                {columns.map((col) => {
                  const colTasks = filteredTasks.filter(
                    (task) => task.column === col.id
                  );

                  return (
                    <div
                      key={col.id}
                      className="rounded-xl border border-[#1A2D47] bg-[#0E1C31] p-2.5"
                    >
                      <div className="mb-2.5 flex items-center justify-between px-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: col.dot }}
                          />
                          <span className="text-xs font-semibold text-[#F1F5F9]">
                            {col.label}
                          </span>
                        </div>
                        <span className="rounded-full bg-[#162B47] px-2 py-0.5 text-[10px] font-semibold text-[#CBD5E1] tabular-nums">
                          {colTasks.length}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {colTasks.length === 0 ? (
                          <p className="rounded-lg border border-dashed border-[#1E324F] px-3 py-4 text-center text-[11px] text-[#627896]">
                            Нет задач по фильтру
                          </p>
                        ) : (
                          colTasks.map((task) => (
                            <div
                              key={task.id}
                              className="rounded-xl border border-[#1E324F] bg-[#12233B] p-3 shadow-[var(--shadow-card)]"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <PriorityBadge priority={task.priority} />
                                <span className="font-mono text-[10px] text-[#627896] tabular-nums">
                                  {task.key}
                                </span>
                              </div>

                              <p className="mt-2 text-xs font-semibold leading-snug text-[#F1F5F9]">
                                {task.title}
                              </p>

                              {task.id === "1" && (
                                <div className="mt-2.5 space-y-1.5 border-t border-[#1A2D47] pt-2">
                                  <div className="flex items-center justify-between text-[10px] text-[#8BA0BC] tabular-nums">
                                    <span>Подзадачи (кликабельно)</span>
                                    <span className="font-semibold text-[#F1F5F9]">
                                      {completedSubtasks}/3
                                    </span>
                                  </div>
                                  <div className="h-1 w-full overflow-hidden rounded-full bg-[#1D3556]">
                                    <div
                                      className="h-full rounded-full bg-[#5FA6F9] transition-all duration-200"
                                      style={{
                                        width: `${(completedSubtasks / 3) * 100}%`,
                                      }}
                                    />
                                  </div>
                                  <div className="flex gap-1.5 pt-0.5">
                                    {["RBAC", "Фильтры", "Тест"].map(
                                      (step, idx) => (
                                        <button
                                          key={step}
                                          type="button"
                                          onClick={() => toggleChecklist(idx)}
                                          className={cn(
                                            "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] transition-colors cursor-pointer",
                                            checklistDone[idx]
                                              ? "border-[#245368] bg-[#163646] text-[#6EE7B7]"
                                              : "border-[#243B5C] bg-[#162B47] text-[#8BA0BC]"
                                          )}
                                        >
                                          <Check className="h-2.5 w-2.5" />
                                          {step}
                                        </button>
                                      )
                                    )}
                                  </div>
                                </div>
                              )}

                              <div className="mt-2.5 flex items-center justify-between border-t border-[#1A2D47] pt-2 text-[10px] text-[#8BA0BC] tabular-nums">
                                <div className="flex items-center gap-2.5">
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar className="h-3 w-3" />
                                    {task.due}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <MessageSquare className="h-3 w-3" />
                                    {task.comments}
                                  </span>
                                  {task.files > 0 && (
                                    <span className="inline-flex items-center gap-1">
                                      <Paperclip className="h-3 w-3" />
                                      {task.files}
                                    </span>
                                  )}
                                </div>

                                <div className="flex -space-x-1.5">
                                  {task.assignees.map((initials) => (
                                    <span
                                      key={initials}
                                      className="flex h-5 w-5 items-center justify-center rounded-full border border-[#12233B] bg-[#1A355B] text-[9px] font-semibold text-[#7DD3FC]"
                                    >
                                      {initials}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4 p-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: "Всего задач", value: "27", note: "по 3 проектам" },
                    {
                      label: "Выполнено",
                      value: `${11 + (completedSubtasks === 3 ? 1 : 0)}`,
                      note: "за 14 дней",
                    },
                    { label: "В работе", value: "12", note: "в активных колонках" },
                    { label: "Скорость", value: "6/нед", note: "+18% к прошлой" },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="rounded-xl border border-[#1A2D47] bg-[#12233B] p-3"
                    >
                      <p className="text-[11px] text-[#8BA0BC]">{kpi.label}</p>
                      <p className="mt-1 text-xl font-semibold text-[#F1F5F9] tabular-nums">
                        {kpi.value}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[#627896]">{kpi.note}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-[#1A2D47] bg-[#0E1C31] p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#F1F5F9]">
                      Динамика сгорания задач
                    </span>
                    <span className="text-[#8BA0BC]">Идеальная vs Фактическая</span>
                  </div>
                  <svg
                    viewBox="0 0 420 110"
                    className="mt-3 h-28 w-full"
                    role="img"
                    aria-label="График сгорания задач"
                  >
                    <line
                      x1="12"
                      y1="14"
                      x2="408"
                      y2="96"
                      stroke="#274267"
                      strokeWidth="2"
                      strokeDasharray="5 5"
                    />
                    <polyline
                      fill="none"
                      stroke="#5FA6F9"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points="12,14 78,24 144,32 210,48 276,56 342,74 408,84"
                    />
                  </svg>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
