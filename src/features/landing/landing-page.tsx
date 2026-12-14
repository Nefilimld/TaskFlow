import { ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import { DemoCtaButton } from "@/features/landing/demo-cta-button";
import { FeaturesBento } from "@/features/landing/features-bento";
import { HeroPreview } from "@/features/landing/hero-preview";
import { LandingNavbar } from "@/features/landing/landing-navbar";

export function LandingPage({
  isAuthenticated,
  demoEnabled,
}: {
  isAuthenticated: boolean;
  demoEnabled: boolean;
}) {
  return (
    <div className="min-h-[100svh] bg-[var(--color-background)] text-[var(--color-foreground)]">
      <LandingNavbar
        isAuthenticated={isAuthenticated}
        demoEnabled={demoEnabled}
      />

      <main>
        {/* Hero-секция в эстетике Sunrise (левосторонний асимметричный сплит) */}
        <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-8">
          <div className="relative overflow-hidden rounded-[24px] bg-[image:var(--gradient-sunrise)] p-6 text-white shadow-[var(--shadow-sunrise-hero)] sm:p-10 lg:p-12">
            <div
              className="sunrise-dots pointer-events-none absolute inset-0 opacity-45"
              aria-hidden="true"
            />

            <div className="relative z-10">
              <div className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-3.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
                    <span className="h-2 w-2 rounded-full bg-[#4ADE80]" />
                    Русскоязычный SaaS для командных проектов
                  </span>

                  <h1 className="mt-5 max-w-2xl text-3xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl">
                    Управляйте задачами и сроками без хаоса в таблицах
                  </h1>

                  <p className="mt-4 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
                    TaskFlow объединяет Kanban-доски, календарь дедлайнов,
                    AI-декомпозицию и аналитику сгорания задач в одном
                    синхронизированном пространстве.
                  </p>

                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    {isAuthenticated ? (
                      <Button asChild size="lg" variant="secondary" className="rounded-full bg-white text-[#0F172A] hover:bg-[#F8FAFC]">
                        <Link href="/app">
                          Открыть рабочее пространство
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                    ) : (
                      <>
                        {demoEnabled && <DemoCtaButton variant="white" />}
                        <Button
                          asChild
                          size="lg"
                          variant="outline"
                          className="rounded-full border-white/40 bg-white/15 text-white hover:bg-white/25 hover:text-white"
                        >
                          <Link href="/login">Войти / Регистрация</Link>
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/25 bg-white/12 p-5 backdrop-blur-md">
                  <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
                    Готово к командной работе
                  </p>
                  <ul className="mt-3 divide-y divide-white/15 text-sm">
                    {[
                      "4 роли доступа (Админ, Менеджер, Участник, Наблюдатель)",
                      "Живое обновление доски через Server-Sent Events",
                      "AI-разбиение задач на чек-листы на русском языке",
                    ].map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#86EFAC]" />
                        <span className="text-white/95">{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <HeroPreview />
            </div>
          </div>
        </section>

        <FeaturesBento />

        {/* Нижний призыв к действию */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="relative overflow-hidden rounded-[24px] bg-[image:var(--gradient-sunrise)] p-8 text-white shadow-[var(--shadow-sunrise-hero)] sm:p-10">
            <div
              className="sunrise-dots pointer-events-none absolute inset-0 opacity-40"
              aria-hidden="true"
            />
            <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-xl">
                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  Запустите проектную доску за один клик
                </h2>
                <p className="mt-2 text-sm text-white/85 sm:text-base">
                  В демо-пространстве FlowForge Studio уже подготовлены 3
                  проекта, 30 задач и графики за последние 14 дней.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {isAuthenticated ? (
                  <Button
                    asChild
                    size="lg"
                    className="rounded-full bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                  >
                    <Link href="/app">
                      Перейти в пространство
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                ) : (
                  <>
                    {demoEnabled && <DemoCtaButton variant="white" />}
                    <Button
                      asChild
                      size="lg"
                      variant="outline"
                      className="rounded-full border-white/40 bg-white/15 text-white hover:bg-white/25 hover:text-white"
                    >
                      <Link href="/register">Регистрация</Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface-2)]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-[var(--color-muted-foreground)] sm:flex-row sm:items-center sm:px-6">
          <BrandLogo tone="light" />
          <div className="flex flex-wrap items-center gap-6">
            <a href="#preview" className="hover:text-[var(--color-foreground)]">
              Интерфейс
            </a>
            <a href="#features" className="hover:text-[var(--color-foreground)]">
              Возможности
            </a>
            <Link href="/login" className="hover:text-[var(--color-foreground)]">
              Вход
            </Link>
            <Link href="/register" className="hover:text-[var(--color-foreground)]">
              Регистрация
            </Link>
          </div>
          <p className="text-xs text-[var(--color-subtle-foreground)]">
            TaskFlow • Управление проектами
          </p>
        </div>
      </footer>
    </div>
  );
}
