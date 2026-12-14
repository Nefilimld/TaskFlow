import { Suspense } from "react";
import { ListViewSkeleton } from "@/components/ui/skeletons";
import { ListView } from "@/features/list/list-view";
import { getProjectBoardSnapshot } from "@/lib/board/queries";
import { requireProjectAccessBySlug } from "@/lib/rbac";

export default async function ProjectListPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; projectKey: string }>;
}) {
  const { workspaceSlug, projectKey } = await params;
  const access = await requireProjectAccessBySlug(workspaceSlug, projectKey);
  const snapshot = await getProjectBoardSnapshot(access);

  return (
    <Suspense fallback={<ListViewSkeleton />}>
      <ListView initialData={snapshot} />
    </Suspense>
  );
}
