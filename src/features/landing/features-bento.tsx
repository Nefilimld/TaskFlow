"use client";

import {
  BarChart3,
  CalendarClock,
  Check,
  Kanban,
  Radio,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function FeaturesBento() {
  const [aiSteps, setAiSteps] = useState([
    { title: "Спроектировать схему индексов PostgreSQL", done: true },
    { title: "Добавить транзакционный reorder колонок", done: true },
    { title: "Покрыть сценарии роли Наблюдатель", done: false },
  ]);

  function toggleAiStep(index: number) {
    setAiSteps((prev) =>
      prev.map((step, idx) =>
        idx === index ? { ...step, done: !step.done } : step
      )
    );
  }

  return (
    <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent)]">
          Архитектура рабочего процесса
        </p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--color-foreground)] sm:text-4xl">
          Всё для планирования, контроля сроков и командной скорости
        </h2>
        <p className="mt-3 text-base text-[var(--color-muted-foreground)]">
          Пять модулей работают на единой модели данных с проверкой ролей,
          мгновенным откликом интерфейса и синхронизацией между вкладками.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 1. Kanban-доска (7 колонок) */}
        <article className="relative overflow-hidden rounded-3xl bg-[image:var(--gradient-sunrise-card)] p-6 text-white shadow-[var(--shadow-card)] lg:col-span-7 sm:p-8">
          <div
            className="sunrise-dots pointer-events-none absolute inset-0 opacity-45"
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full flex-col justify-between gap-6">
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/30 bg-white/15">
                <Kanban className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-xl font-semibold">
                Kanban-доска с мгновенным откликом
              </h3>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/85">
                Плавное перетаскивание карточек и колонок с лимитами задач в работе,
                обложками и мгновенным откатом при ошибке сети.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/25 bg-[#0E1C31]/90 p-4 text-[#F1F5F9] backdrop-blur-sm">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#7DD3FC]">В работе</span>
                  <span className="font-mono text-[11px] text-[#8BA0BC] tabular-nums">
                    TF-12
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold">
                  Синхронизация позиций внутри транзакции
                </p>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#1D3556]">
                  <div className="h-full w-3/4 rounded-full bg-[#5FA6F9]" />
                </div>
              </div>

              <div className="rounded-2xl border border-white/25 bg-white/95 p-4 text-[#0F172A] shadow-sm">
                <div className="flex items-center justify-between text-xs">
                  <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-medium text-[#047857]">
                    Готово
                  </span>
                  <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                    TF-09
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold">
                  Автоматическая фиксация даты завершения
                </p>
                <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                  Закрыто на 2 дня раньше срока
                </p>
              </div>
            </div>
          </div>
        </article>

        {/* 2. AI-декомпозиция (5 колонок) */}
        <article className="rounded-3xl border border-[var(--color-border)] bg-[image:var(--gradient-sunrise-wash)] p-6 shadow-[var(--shadow-card)] lg:col-span-5 sm:p-8">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--color-accent-border)] bg-white text-[var(--color-accent)] shadow-[var(--shadow-xs)]">
            <Sparkles className="h-5 w-5" />
          </span>
          <h3 className="mt-4 text-xl font-semibold text-[var(--color-foreground)]">
            AI-декомпозиция задачи
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted-foreground)]">
            Кнопка «Разбить с AI» предлагает 4–7 конкретных подзадач на русском
            через Gemini, OpenAI или встроенный эвристический генератор.
          </p>

          <div className="mt-5 space-y-2 rounded-2xl border border-[var(--color-border)] bg-white p-3.5 shadow-[var(--shadow-xs)]">
            {aiSteps.map((step, idx) => (
              <button
                key={step.title}
                type="button"
                onClick={() => toggleAiStep(idx)}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors hover:bg-[var(--color-surface-2)] cursor-pointer"
              >
                <span
                  className={cn(
                    "flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-colors",
                    step.done
                      ? "border-[var(--color-accent)] bg-[var(--color-accent)] text-white"
                      : "border-[var(--color-border-strong)] bg-white"
                  )}
                >
                  {step.done && <Check className="h-3 w-3" />}
                </span>
                <span
                  className={cn(
                    "font-medium",
                    step.done
                      ? "text-[var(--color-muted-foreground)] line-through"
                      : "text-[var(--color-foreground)]"
                  )}
                >
                  {step.title}
                </span>
              </button>
            ))}
          </div>
        </article>

        {/* 3. Календарь дедлайнов (5 колонок) */}
        <article className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-2)] p-6 shadow-[var(--shadow-card)] lg:col-span-5 sm:p-8">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--color-border)] bg-white text-[var(--color-accent)]">
            <CalendarClock className="h-5 w-5" />
          </span>
          <h3 className="mt-4 text-xl font-semibold text-[var(--color-foreground)]">
            Календарь дедлайнов и напоминания
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted-foreground)]">
            Сетка месяца и недели с цветовой индикацией сроков, переносом
            дедлайнов и уведомлениями за 24 часа до срока.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--color-border)] bg-white p-3 tabular-nums sm:grid-cols-4">
            {[
              { day: "Пн 14", label: "Релиз API", tone: "bg-[#EFF6FF] text-[#1D4ED8]" },
              { day: "Вт 15", label: "Отчёт KPI", tone: "bg-[#FFF7ED] text-[#C2410C]" },
              { day: "Ср 16", label: "Ревью UI", tone: "bg-[#ECFDF5] text-[#047857]" },
              { day: "Чт 17", label: "Права RBAC", tone: "bg-[#FEF2F2] text-[#B91C1C]" },
            ].map((slot) => (
              <div
                key={slot.day}
                className="rounded-xl border border-[var(--color-border)] p-2"
              >
                <p className="text-[11px] font-medium text-[var(--color-muted-foreground)]">
                  {slot.day}
                </p>
                <span
                  className={cn(
                    "mt-2 block truncate rounded-md px-1.5 py-1 text-[10px] font-semibold",
                    slot.tone
                  )}
                >
                  {slot.label}
                </span>
              </div>
            ))}
          </div>
        </article>

        {/* 4. Аналитика и Burndown (7 колонок, тёмный контрастный акцент) */}
        <article
          data-surface="workspace"
          data-theme-lock="dark"
          className="rounded-3xl border border-[#1E324F] bg-[#0A1424] p-6 text-[#F1F5F9] shadow-[var(--shadow-panel)] lg:col-span-7 sm:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#274267] bg-[#12233B] text-[#5FA6F9]">
                <BarChart3 className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-xl font-semibold">
                Аналитика, сгорание задач и темп команды
              </h3>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#8BA0BC]">
                Отслеживайте идеальную и фактическую кривую сгорания, просроченные
                задачи и распределение нагрузки по участникам и приоритетам.
              </p>
            </div>

            <div className="rounded-2xl border border-[#1E324F] bg-[#12233B] px-4 py-3 text-right tabular-nums">
              <p className="text-[11px] text-[#8BA0BC]">Скорость за неделю</p>
              <p className="mt-0.5 text-2xl font-semibold text-[#6EE7B7]">
                +18%
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-[#1A2D47] bg-[#0E1C31] p-4">
            <svg
              viewBox="0 0 500 100"
              className="h-24 w-full"
              role="img"
              aria-label="Сравнение идеальной и фактической линии сгорания"
            >
              <line
                x1="12"
                y1="14"
                x2="488"
                y2="88"
                stroke="#274267"
                strokeWidth="2"
                strokeDasharray="6 6"
              />
              <polyline
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="12,14 90,22 170,35 250,42 330,60 410,72 488,82"
              />
            </svg>
          </div>
        </article>

        {/* 5. Real-time и RBAC (12 колонок) */}
        <article
          id="teams"
          className="flex flex-col justify-between gap-6 rounded-3xl border border-[var(--color-border)] bg-white p-6 shadow-[var(--shadow-card)] lg:col-span-12 lg:flex-row lg:items-center sm:p-8"
        >
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-accent-border)] bg-[var(--color-accent-soft)] px-3 py-1 text-xs font-medium text-[var(--color-accent)]">
              <Radio className="h-3.5 w-3.5" />
              Синхронизация в реальном времени и RBAC
            </div>
            <h3 className="mt-3 text-xl font-semibold text-[var(--color-foreground)]">
              Изменения доски появляются у всей команды без перезагрузки страницы
            </h3>
            <p className="mt-1.5 text-sm text-[var(--color-muted-foreground)]">
              Потоки Server-Sent Events мгновенно обновляют статусы, подзадачи и
              комментарии с упоминаниями, а роли Администратор, Менеджер,
              Участник и Наблюдатель проверяются на сервере.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 tabular-nums">
            {["Администратор", "Менеджер", "Участник", "Наблюдатель"].map(
              (role) => (
                <span
                  key={role}
                  className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-secondary-foreground)]"
                >
                  {role}
                </span>
              )
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
