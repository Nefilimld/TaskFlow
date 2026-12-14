import { FolderKanban, LogOut } from "lucide-react";
import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceBySlug } from "@/lib/rbac";

async function logoutAction() {
  "use server";
  await signOut({ redirectTo: "/login" });
}

export default async function WorkspaceIndexPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const context = await requireWorkspaceBySlug(workspaceSlug);

  const firstProject = await prisma.project.findFirst({
    where: {
      workspaceId: context.workspace.id,
      isArchived: false,
    },
    orderBy: { createdAt: "asc" },
    select: { key: true },
  });

  if (firstProject) {
    redirect(`/w/${context.workspace.slug}/projects/${firstProject.key}/board`);
  }

  return (
    <main className="flex min-h-[100svh] items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-7 shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between gap-4">
          <BrandLogo />
          <form action={logoutAction}>
            <Button type="submit" variant="outline" size="sm">
              <LogOut className="h-3.5 w-3.5" />
              Выйти
            </Button>
          </form>
        </div>

        <div className="mt-6 flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
            <FolderKanban className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-[var(--color-foreground)]">
              В пространстве «{context.workspace.name}» пока нет проектов
            </h1>
            <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
              Создание новых проектов через интерфейс появится в следующих
              фазах разработки.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
