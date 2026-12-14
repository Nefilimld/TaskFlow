import { ArrowRight, Menu } from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DemoCtaButton } from "@/features/landing/demo-cta-button";

export function LandingNavbar({
  isAuthenticated,
  demoEnabled,
}: {
  isAuthenticated: boolean;
  demoEnabled: boolean;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-surface-glass)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="shrink-0">
          <BrandLogo tone="light" />
        </Link>

        <nav
          aria-label="Навигация по странице"
          className="hidden items-center gap-6 text-sm font-medium text-[var(--color-secondary-foreground)] md:flex"
        >
          <a
            href="#preview"
            className="whitespace-nowrap transition-colors hover:text-[var(--color-accent)]"
          >
            Интерфейс
          </a>
          <a
            href="#features"
            className="whitespace-nowrap transition-colors hover:text-[var(--color-accent)]"
          >
            Возможности
          </a>
          <a
            href="#teams"
            className="whitespace-nowrap transition-colors hover:text-[var(--color-accent)]"
          >
            Для команд
          </a>
        </nav>

        <div className="hidden items-center gap-2.5 sm:flex">
          {isAuthenticated ? (
            <Button asChild variant="sunrise" size="default">
              <Link href="/app">
                Открыть рабочее пространство
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          ) : (
            <>
              <Button
                asChild
                variant="outline"
                size="default"
                className="rounded-full"
              >
                <Link href="/login">Войти</Link>
              </Button>
              {demoEnabled ? (
                <DemoCtaButton
                  label="Демо в 1 клик"
                  className="h-9.5 px-4 text-xs sm:text-sm"
                />
              ) : (
                <Button asChild variant="sunrise" size="default">
                  <Link href="/register">
                    Начать работу
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-2 sm:hidden">
          {isAuthenticated ? (
            <Button asChild variant="sunrise" size="sm">
              <Link href="/app">В приложение</Link>
            </Button>
          ) : (
            <Button asChild variant="sunrise" size="sm">
              <Link href="/login">Войти</Link>
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Открыть меню"
                className="rounded-full"
              >
                <Menu className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent surface="landing" align="end">
              <DropdownMenuItem asChild>
                <a href="#preview">Интерфейс</a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href="#features">Возможности</a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href="#teams">Для команд</a>
              </DropdownMenuItem>
              {!isAuthenticated && (
                <DropdownMenuItem asChild>
                  <Link href="/register">Регистрация</Link>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
