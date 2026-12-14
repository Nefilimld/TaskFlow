import { Suspense } from "react";
import { ProjectHeaderBridge } from "@/components/layout/project-header-bridge";
import { WorkspaceSettingsView } from "@/features/settings/workspace-settings-view";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceBySlug } from "@/lib/rbac";

export default async function WorkspaceSettingsPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const access = await requireWorkspaceBySlug(workspaceSlug);

  const [projectsRaw, tags, totalUserWorkspaces] = await Promise.all([
    prisma.project.findMany({
      where: { workspaceId: access.workspace.id, isArchived: false },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        key: true,
        description: true,
        color: true,
        _count: {
          select: { tasks: true },
        },
      },
    }),
    prisma.tag.findMany({
      where: { workspaceId: access.workspace.id },
      orderBy: { name: "asc" },
      select: { id: true, name: true, color: true },
    }),
    prisma.workspaceMember.count({
      where: { userId: access.user.id },
    }),
  ]);

  const initialProjects = projectsRaw.map((project) => ({
    id: project.id,
    name: project.name,
    key: project.key,
    description: project.description,
    color: project.color,
    tasksCount: project._count.tasks,
  }));

  return (
    <>
      <Suspense
        fallback={
          <div className="h-14 border-b border-[var(--color-border)] bg-[var(--color-header)]" />
        }
      >
        <ProjectHeaderBridge />
      </Suspense>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6">
        <WorkspaceSettingsView
          workspace={{
            id: access.workspace.id,
            name: access.workspace.name,
            slug: access.workspace.slug,
            accentColor: access.workspace.accentColor,
            role: access.membership.role,
          }}
          totalUserWorkspaces={totalUserWorkspaces}
          initialProjects={initialProjects}
          initialTags={tags}
        />
      </main>
    </>
  );
}
