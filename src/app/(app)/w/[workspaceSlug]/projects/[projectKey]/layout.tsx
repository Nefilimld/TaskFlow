import { Suspense, type ReactNode } from "react";
import { ProjectHeaderBridge } from "@/components/layout/project-header-bridge";
import { prisma } from "@/lib/prisma";
import { requireProjectAccessBySlug } from "@/lib/rbac";

export default async function ProjectLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ workspaceSlug: string; projectKey: string }>;
}) {
  const { workspaceSlug, projectKey } = await params;
  const access = await requireProjectAccessBySlug(workspaceSlug, projectKey);

  const columns = await prisma.boardColumn.findMany({
    where: { projectId: access.project.id },
    orderBy: { position: "asc" },
    select: {
      id: true,
      name: true,
      color: true,
    },
  });

  return (
    <>
      <Suspense fallback={<div className="h-[88px] border-b border-[var(--color-border)] bg-[var(--color-header)]" />}>
        <ProjectHeaderBridge project={access.project} columns={columns} />
      </Suspense>
      <main className="flex-1 px-4 py-3.5 sm:px-6">{children}</main>
    </>
  );
}
