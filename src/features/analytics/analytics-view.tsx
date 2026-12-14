"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AnimatedBackground } from "@/components/motion-primitives/animated-background";
import { EmptyState } from "@/components/ui/empty-state";
import { AnalyticsSkeleton, Skeleton } from "@/components/ui/skeletons";
import { ViewTransition } from "@/components/ui/view-transition";
import { cn } from "@/lib/utils";
import type { AnalyticsRange, ProjectAnalyticsDto } from "@/types/analytics";

interface AnalyticsViewProps {
  projectId: string;
  projectKey: string;
  projectName: string;
  workspaceSlug: string;
  initialAnalytics: ProjectAnalyticsDto;
}

const RANGE_OPTIONS: ReadonlyArray<{ value: AnalyticsRange; label: string }> = [
  { value: "7d", label: "7 дней" },
  { value: "14d", label: "14 дней" },
  { value: "30d", label: "30 дней" },
];

interface TooltipEntry {
  name?: string | number;
  value?: string | number;
  color?: string;
  dataKey?: string | number;
  payload?: Record<string, unknown>;
}

interface DarkGlassTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<TooltipEntry>;
  label?: string | number;
  suffix?: string;
}

function DarkGlassTooltip({
  active,
  payload,
  label,
  suffix = "задач",
}: DarkGlassTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div
      className="rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface-glass)] px-3.5 py-2.5 text-xs shadow-[var(--shadow-panel)] backdrop-blur-md"
    >
      {label !== undefined && label !== "" && (
        <p className="mb-1.5 font-semibold text-[var(--color-foreground)]">
          {String(label)}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div
            key={`${String(entry.dataKey ?? entry.name ?? idx)}`}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex items-center gap-1.5 text-[var(--color-secondary-foreground)]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color ?? "#5FA6F9" }}
              />
              {String(entry.name ?? "")}
            </span>
            <span className="font-semibold text-[var(--color-foreground)] tabular-nums">
              {String(entry.value ?? 0)} {suffix}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function BurndownTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ReadonlyArray<TooltipEntry>;
  label?: string | number;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const firstPayload = payload[0]?.payload;
  const completedOnDay =
    typeof firstPayload?.completedOnDay === "number"
      ? firstPayload.completedOnDay
      : 0;

  return (
    <div className="rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface-glass)] px-3.5 py-2.5 text-xs shadow-[var(--shadow-panel)] backdrop-blur-md">
      <p className="mb-1.5 font-semibold text-[var(--color-foreground)]">
        {String(label ?? "")}
      </p>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div
            key={`${String(entry.dataKey ?? idx)}`}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex items-center gap-1.5 text-[var(--color-secondary-foreground)]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color ?? "#5FA6F9" }}
              />
              {String(entry.name ?? "")}
            </span>
            <span className="font-semibold text-[var(--color-foreground)] tabular-nums">
              {String(entry.value ?? 0)}
            </span>
          </div>
        ))}
        <div className="mt-1.5 flex items-center justify-between gap-4 border-t border-[var(--color-border)] pt-1.5">
          <span className="text-[var(--color-muted-foreground)]">
            Закрыто за день
          </span>
          <span className="font-semibold text-[#34D399] tabular-nums">
            +{completedOnDay}
          </span>
        </div>
      </div>
    </div>
  );
}

export function AnalyticsView({
  projectId,
  projectKey,
  projectName,
  workspaceSlug,
  initialAnalytics,
}: AnalyticsViewProps) {
  const [range, setRange] = useState<AnalyticsRange>(initialAnalytics.range);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const { data, isLoading, isError, isFetching, refetch } =
    useQuery<ProjectAnalyticsDto>({
      queryKey: ["project-analytics", projectId, range],
      queryFn: async () => {
        const response = await fetch(
          `/api/projects/${projectId}/analytics?range=${range}`
        );
        const payload = (await response.json()) as {
          data?: ProjectAnalyticsDto;
          error?: { message?: string };
        };
        if (!response.ok || !payload.data) {
          throw new Error(
            payload.error?.message ?? "Не удалось загрузить статистику проекта"
          );
        }
        return payload.data;
      },
      initialData: range === initialAnalytics.range ? initialAnalytics : undefined,
      staleTime: 20_000,
    });

  if (isLoading && !data) {
    return <AnalyticsSkeleton />;
  }

  if (isError || !data) {
    return (
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-8 text-center">
        <p className="text-sm font-semibold text-[var(--color-foreground)]">
          Не удалось загрузить аналитику проекта
        </p>
        <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
          Проверьте подключение и повторите попытку.
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-surface-3)] active:scale-[0.97]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Повторить
        </button>
      </div>
    );
  }

  const { kpis, burndown, byStatus, byPriority, byAssignee } = data;
  const overdueHref = `/w/${workspaceSlug}/projects/${projectKey}/board?overdue=1`;
  const totalCompletedInRange = burndown.reduce(
    (sum, pt) => sum + pt.completedOnDay,
    0
  );

  const deltaLabel =
    kpis.velocityDelta > 0
      ? `+${kpis.velocityDelta} к прошлой неделе`
      : kpis.velocityDelta < 0
        ? `${kpis.velocityDelta} к прошлой неделе`
        : "Без изменений к прошлой неделе";

  return (
    <ViewTransition className="space-y-6">
      {/* Заголовок и фильтр периода */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[var(--color-foreground)]">
            Статистика выполнения
          </h2>
          <p className="text-xs text-[var(--color-muted-foreground)]">
            Проект {projectName} ({projectKey}) · сгорание, статусы и загрузка
            команды
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {isFetching && (
            <span className="text-xs text-[var(--color-muted-foreground)]">
              Обновление...
            </span>
          )}
          <div className="inline-flex items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-1">
            <AnimatedBackground
              defaultValue={range}
              onValueChange={(value) => {
                if (value === "7d" || value === "14d" || value === "30d") {
                  setRange(value);
                }
              }}
              className="rounded-lg border border-[var(--color-accent-border)] bg-[var(--color-accent-soft)]"
            >
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  data-id={opt.value}
                  type="button"
                  className={cn(
                    "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors active:scale-[0.97]",
                    range === opt.value
                      ? "text-[var(--color-foreground)]"
                      : "text-[var(--color-secondary-foreground)] hover:text-[var(--color-foreground)]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </AnimatedBackground>
          </div>
        </div>
      </div>

      {/* 4 KPI-карточки */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--color-muted-foreground)]">
              Выполнено задач
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#34D399]/25 bg-[#34D399]/10 text-[#34D399]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)] tabular-nums">
              {kpis.completedTasks}
            </span>
            <span className="rounded-full border border-[#34D399]/30 bg-[#34D399]/10 px-2 py-0.5 text-xs font-semibold text-[#34D399] tabular-nums">
              {kpis.completionRate}%
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[var(--color-subtle-foreground)] tabular-nums">
            Всего задач в проекте: {kpis.totalTasks}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--color-muted-foreground)]">
              В работе
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#5FA6F9]/25 bg-[#5FA6F9]/10 text-[#5FA6F9]">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)] tabular-nums">
              {kpis.inProgressTasks}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[var(--color-subtle-foreground)] tabular-nums">
            {kpis.dueSoonTasks > 0
              ? `Дедлайн в ближайшие 24ч: ${kpis.dueSoonTasks}`
              : "Активные задачи в открытых колонках"}
          </p>
        </div>

        <Link
          href={overdueHref}
          className={cn(
            "group rounded-2xl border bg-[var(--color-surface-1)] p-5 shadow-[var(--shadow-card)] transition-all hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-2)] active:scale-[0.99]",
            kpis.overdueTasks > 0
              ? "border-[#F87171]/35"
              : "border-[var(--color-border)]"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--color-muted-foreground)]">
              Просрочено
            </span>
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-xl border",
                kpis.overdueTasks > 0
                  ? "border-[#F87171]/30 bg-[#F87171]/10 text-[#F87171]"
                  : "border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-muted-foreground)]"
              )}
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span
              className={cn(
                "text-2xl font-semibold tracking-tight tabular-nums",
                kpis.overdueTasks > 0
                  ? "text-[#F87171]"
                  : "text-[var(--color-foreground)]"
              )}
            >
              {kpis.overdueTasks}
            </span>
          </div>
          <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[var(--color-accent)] group-hover:underline">
            Открыть на доске с фильтром
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </p>
        </Link>

        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--color-muted-foreground)]">
              Скорость (за 7 дней)
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#A78BFA]/25 bg-[#A78BFA]/10 text-[#A78BFA]">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-[var(--color-foreground)] tabular-nums">
              {kpis.velocityPerWeek}
            </span>
            <span className="text-xs text-[var(--color-muted-foreground)]">
              задач / нед
            </span>
          </div>
          <p
            className={cn(
              "mt-1.5 text-xs font-medium tabular-nums",
              kpis.velocityDelta > 0
                ? "text-[#34D399]"
                : kpis.velocityDelta < 0
                  ? "text-[#F87171]"
                  : "text-[var(--color-subtle-foreground)]"
            )}
          >
            {deltaLabel}
          </p>
        </div>
      </div>

      {kpis.totalTasks === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="Пока нет задач для построения графиков"
          description="Добавьте первые задачи на Kanban-доску или в список — здесь появятся график сгорания, распределение по статусам и загрузка команды."
        />
      ) : (
        <>
          {/* Ряд 1: Burndown (8 кол.) + Статусы Donut (4 кол.) */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 shadow-[var(--shadow-card)] lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--color-foreground)]">
                    График сгорания задач
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">
                    Фактический остаток открытых задач относительно идеальной
                    траектории
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="flex items-center gap-1.5 text-[var(--color-secondary-foreground)]">
                    <span className="h-2 w-2 rounded-full bg-[#5FA6F9]" />
                    Факт
                  </span>
                  <span className="flex items-center gap-1.5 text-[var(--color-muted-foreground)]">
                    <span className="h-0.5 w-3 border-t-2 border-dashed border-[#64748B]" />
                    План
                  </span>
                </div>
              </div>

              <div className="mt-5 h-72 w-full">
                {mounted ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={burndown}
                      margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient
                          id="burndownActualFill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#5FA6F9"
                            stopOpacity={0.34}
                          />
                          <stop
                            offset="100%"
                            stopColor="#5FA6F9"
                            stopOpacity={0.02}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--color-chart-grid)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "var(--color-chart-axis)", fontSize: 11 }}
                        axisLine={{ stroke: "var(--color-chart-grid)" }}
                        tickLine={false}
                        minTickGap={18}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: "var(--color-chart-axis)", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<BurndownTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="ideal"
                        name="Идеальная линия"
                        stroke="#64748B"
                        strokeWidth={1.75}
                        strokeDasharray="5 5"
                        fill="none"
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Area
                        type="monotone"
                        dataKey="actual"
                        name="Осталось задач"
                        stroke="#5FA6F9"
                        strokeWidth={2.5}
                        fill="url(#burndownActualFill)"
                        activeDot={{ r: 5, fill: "#5FA6F9", stroke: "var(--color-surface-1)", strokeWidth: 2 }}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <Skeleton className="h-full w-full rounded-xl" />
                )}
              </div>
            </section>

            <section className="flex flex-col rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 shadow-[var(--shadow-card)] lg:col-span-4">
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-foreground)]">
                  Распределение по статусам
                </h3>
                <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">
                  Текущее состояние по колонкам доски
                </p>
              </div>

              <div className="relative mt-4 h-48 w-full">
                {mounted ? (
                  <>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={byStatus}
                          dataKey="count"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={54}
                          outerRadius={80}
                          paddingAngle={3}
                          stroke="none"
                          isAnimationActive={false}
                        >
                          {byStatus.map((item) => (
                            <Cell key={item.columnId} fill={item.color} />
                          ))}
                        </Pie>
                        <Tooltip content={<DarkGlassTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-xl font-semibold text-[var(--color-foreground)] tabular-nums">
                        {kpis.completionRate}%
                      </span>
                      <span className="text-[11px] text-[var(--color-muted-foreground)]">
                        готово
                      </span>
                    </div>
                  </>
                ) : (
                  <Skeleton className="h-full w-full rounded-xl" />
                )}
              </div>

              <div className="mt-4 space-y-2 border-t border-[var(--color-border)] pt-3">
                {byStatus.map((col) => (
                  <div
                    key={col.columnId}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="flex items-center gap-2 truncate text-[var(--color-secondary-foreground)]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: col.color }}
                      />
                      <span className="truncate">{col.name}</span>
                    </span>
                    <span className="shrink-0 font-semibold text-[var(--color-foreground)] tabular-nums">
                      {col.count}{" "}
                      <span className="font-normal text-[var(--color-muted-foreground)]">
                        ({col.share}%)
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Ряд 2: Приоритеты (5 кол.) + Загруженность по исполнителям (7 кол.) */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 shadow-[var(--shadow-card)] lg:col-span-5">
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-foreground)]">
                  Распределение по приоритетам
                </h3>
                <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">
                  Баланс критических, высоких и плановых задач
                </p>
              </div>

              <div className="mt-5 h-64 w-full">
                {mounted ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={byPriority}
                      margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--color-chart-grid)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "var(--color-chart-axis)", fontSize: 11 }}
                        axisLine={{ stroke: "var(--color-chart-grid)" }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: "var(--color-chart-axis)", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(95,166,249,0.08)" }}
                        content={<DarkGlassTooltip />}
                      />
                      <Bar
                        dataKey="count"
                        name="Задач"
                        radius={[8, 8, 0, 0]}
                        maxBarSize={44}
                        isAnimationActive={false}
                      >
                        {byPriority.map((item) => (
                          <Cell key={item.priority} fill={item.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <Skeleton className="h-full w-full rounded-xl" />
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 shadow-[var(--shadow-card)] lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--color-foreground)]">
                    Загруженность по исполнителям
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">
                    Закрытые, активные и просроченные задачи на участника
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs text-[var(--color-secondary-foreground)]">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                    Выполнено
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#5FA6F9]" />
                    В работе
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#F87171]" />
                    Просрочено
                  </span>
                </div>
              </div>

              <div className="mt-5 h-64 w-full">
                {mounted ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={byAssignee}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--color-chart-grid)"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fill: "var(--color-chart-axis)", fontSize: 11 }}
                        axisLine={{ stroke: "var(--color-chart-grid)" }}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={132}
                        tick={{ fill: "var(--color-chart-axis-strong)", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(95,166,249,0.08)" }}
                        content={<DarkGlassTooltip />}
                      />
                      <Bar
                        dataKey="completed"
                        name="Выполнено"
                        stackId="workload"
                        fill="#34D399"
                        radius={[0, 0, 0, 0]}
                        maxBarSize={22}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="active"
                        name="В работе"
                        stackId="workload"
                        fill="#5FA6F9"
                        radius={[0, 0, 0, 0]}
                        maxBarSize={22}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="overdue"
                        name="Просрочено"
                        stackId="workload"
                        fill="#F87171"
                        radius={[0, 6, 6, 0]}
                        maxBarSize={22}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <Skeleton className="h-full w-full rounded-xl" />
                )}
              </div>
            </section>
          </div>

          {/* Ряд 3: Активность выполнения по дням */}
          <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5 shadow-[var(--shadow-card)]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-foreground)]">
                  Активность выполнения по дням
                </h3>
                <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">
                  Количество закрытых задач по дням за выбранный период
                </p>
              </div>
              <span className="rounded-full border border-[#34D399]/30 bg-[#34D399]/10 px-3 py-1 text-xs font-semibold text-[#34D399] tabular-nums">
                Закрыто за период: {totalCompletedInRange}
              </span>
            </div>

            <div className="mt-5 h-56 w-full">
              {mounted ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={burndown}
                    margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--color-chart-grid)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: "var(--color-chart-axis)", fontSize: 11 }}
                      axisLine={{ stroke: "var(--color-chart-grid)" }}
                      tickLine={false}
                      minTickGap={14}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: "var(--color-chart-axis)", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(52,211,153,0.08)" }}
                      content={<DarkGlassTooltip suffix="закрыто" />}
                    />
                    <Bar
                      dataKey="completedOnDay"
                      name="Закрыто за день"
                      fill="#34D399"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Skeleton className="h-full w-full rounded-xl" />
              )}
            </div>
          </section>
        </>
      )}
    </ViewTransition>
  );
}
