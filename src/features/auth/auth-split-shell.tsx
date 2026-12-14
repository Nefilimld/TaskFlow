"use client";

import { ArrowLeft, Calendar, CheckCircle2, MessageSquare, Paperclip } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { PriorityBadge } from "@/components/ui/priority-badge";

export function AuthSplitShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-[100svh] lg:grid-cols-[1.15fr_0.85fr]">
      {/* Левая витринная колонка Sunrise */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[image:var(--gradient-sunrise)] p-10 text-white xl:p-14 lg:flex">
        <div
          className="sunrise-dots pointer-events-none absolute inset-0 opacity-45"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-xl">
          <div className="flex items-center justify-between gap-4">
            <BrandLogo tone="on-accent" />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/25"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              На главную
            </Link>
          </div>

          <h1 className="mt-12 text-4xl font-semibold leading-[1.12] tracking-tight text-white xl:text-[42px]">
            Спокойный ритм командной работы
          </h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-white/90">
            Прозрачные Kanban-доски, контроль дедлайнов, AI-декомпозиция и
            синхронизация участников без лишнего шума.
          </p>

          {/* Матовый кант Sunrise + карточка Deep Navy */}
          <div className="mt-10 max-w-lg rounded-[20px] border border-white/35 bg-white/18 p-2.5 backdrop-blur-md">
            <div
              data-surface="workspace"
              className="rounded-2xl border border-[#1E324F] bg-[#0E1C31] p-5 text-[#F1F5F9] shadow-[var(--shadow-panel)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <PriorityBadge priority="HIGH" />
                  <span className="rounded-full border border-[#1E324F] bg-[#162B47] px-2.5 py-0.5 text-[11px] font-medium text-[#CBD5E1]">
                    Фронтенд
                  </span>
                </div>
                <span className="font-mono text-xs text-[#627896] tabular-nums">
                  TF-104
                </span>
              </div>

              <p className="mt-3 text-base font-semibold text-[#F1F5F9]">
                Синхронизация карточек и прав доступа RBAC
              </p>
              <p className="mt-1 text-sm text-[#8BA0BC]">
                Мгновенный отклик доски, история действий и уведомления по срокам.
              </p>

              <div className="mt-4">
                <div className="flex items-center justify-between text-xs text-[#8BA0BC] tabular-nums">
                  <span>Подзадачи</span>
                  <span className="font-semibold text-[#F1F5F9]">4/5</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1D3556]">
                  <div className="h-full w-4/5 rounded-full bg-[#5FA6F9]" />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#1A2D47] pt-3 text-xs text-[#8BA0BC]">
                <div className="flex items-center -space-x-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#0E1C31] bg-[#1A355B] text-[10px] font-semibold text-[#7DD3FC]">
                    АМ
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#0E1C31] bg-[#163646] text-[10px] font-semibold text-[#5EEAD4]">
                    МО
                  </span>
                </div>

                <div className="flex items-center gap-3 tabular-nums">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--color-priority-high-border)] bg-[var(--color-priority-high-bg)] px-2 py-0.5 font-medium text-[var(--color-priority-high-text)]">
                    <Calendar className="h-3 w-3" />
                    Сегодня
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="h-3.5 w-3.5" />4
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Paperclip className="h-3.5 w-3.5" />2
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between rounded-xl border border-white/25 bg-[#0A1424]/90 px-4 py-3 text-xs text-[#CBD5E1]">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#6EE7B7]" />
                <span>Real-time события между открытыми вкладками</span>
              </div>
              <span className="rounded-full bg-[#163646] px-2 py-0.5 font-medium text-[#6EE7B7] tabular-nums">
                SSE
              </span>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-white/75">
          TaskFlow — рабочее пространство для продуктовых и инженерных команд
        </p>
      </aside>

      {/* Правая панель входа (Deep Navy) */}
      <main
        data-surface="workspace"
        className="workspace-ambient flex flex-col justify-center border-[#1A2D47] bg-[#070D18] px-6 py-10 text-[#F1F5F9] sm:px-10 lg:border-l lg:px-12"
      >
        <div className="mx-auto w-full max-w-[420px]">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <BrandLogo tone="dark" />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8BA0BC] hover:text-[#F1F5F9]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              На главную
            </Link>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
          >
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
                {title}
              </h2>
              <p className="mt-1.5 text-sm text-[#8BA0BC]">{subtitle}</p>
            </div>

            <div className="mt-6">{children}</div>

            {footer && <div className="mt-6">{footer}</div>}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
