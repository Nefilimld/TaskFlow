import { Suspense } from "react";
import { KanbanBoardSkeleton } from "@/components/ui/skeletons";
import { KanbanBoard } from "@/features/board/kanban-board";
import { getProjectBoardSnapshot } from "@/lib/board/queries";
import { requireProjectAccessBySlug } from "@/lib/rbac";

export default async function ProjectBoardPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; projectKey: string }>;
}) {
  const { workspaceSlug, projectKey } = await params;
  const access = await requireProjectAccessBySlug(workspaceSlug, projectKey);
  const snapshot = await getProjectBoardSnapshot(access);

  return (
    <Suspense fallback={<KanbanBoardSkeleton />}>
      <KanbanBoard initialData={snapshot} />
    </Suspense>
  );
}
