import { AlertCircle, LogOut } from "lucide-react";
import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import { auth, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function resetSessionAction() {
  "use server";
  await signOut({ redirectTo: "/login" });
}

export default async function AppEntryPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      defaultWorkspaceId: true,
      memberships: {
        orderBy: { joinedAt: "asc" },
        select: {
          workspace: {
            select: {
              id: true,
              slug: true,
              projects: {
                where: { isArchived: false },
                orderBy: { createdAt: "asc" },
                take: 1,
                select: { key: true },
              },
            },
          },
        },
      },
    },
  });

  if (!user) {
    return (
      <main
        data-surface="workspace"
        className="workspace-ambient flex min-h-[100svh] items-center justify-center p-6"
      >
        <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-6 shadow-[var(--shadow-panel)]">
          <BrandLogo />
          <div className="mt-5 flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--color-priority-high-border)] bg-[var(--color-priority-high-bg)] text-[var(--color-priority-high-text)]">
              <AlertCircle className="h-4.5 w-4.5" />
            </span>
            <div>
              <h1 className="text-lg font-semibold text-[var(--color-foreground)]">
                Сессия не найдена в базе данных
              </h1>
              <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
                Похоже, база данных была пересоздана. Нажмите кнопку ниже, чтобы
                очистить устаревшую сессию и войти заново.
              </p>
            </div>
          </div>
          <form action={resetSessionAction} className="mt-6">
            <Button type="submit" className="w-full">
              <LogOut className="h-4 w-4" />
              Войти заново
            </Button>
          </form>
        </div>
      </main>
    );
  }

  const preferredMembership =
    user.memberships.find(
      (item) => item.workspace.id === user.defaultWorkspaceId
    ) ?? user.memberships[0];

  if (!preferredMembership) {
    return (
      <main
        data-surface="workspace"
        className="workspace-ambient flex min-h-[100svh] items-center justify-center p-6"
      >
        <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-6 shadow-[var(--shadow-panel)]">
          <BrandLogo />
          <h1 className="mt-5 text-lg font-semibold text-[var(--color-foreground)]">
            Нет доступных рабочих пространств
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
            Для вашего аккаунта пока не найдено ни одного рабочего пространства.
            Выйдите и создайте новый аккаунт или воспользуйтесь демо-входом.
          </p>
          <form action={resetSessionAction} className="mt-6">
            <Button type="submit" variant="outline" className="w-full">
              <LogOut className="h-4 w-4" />
              Выйти
            </Button>
          </form>
        </div>
      </main>
    );
  }

  const firstProject = preferredMembership.workspace.projects[0];
  if (firstProject) {
    redirect(
      `/w/${preferredMembership.workspace.slug}/projects/${firstProject.key}/board`
    );
  }

  redirect(`/w/${preferredMembership.workspace.slug}`);
}
