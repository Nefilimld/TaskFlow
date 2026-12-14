import { Suspense } from "react";
import { AnalyticsSkeleton } from "@/components/ui/skeletons";
import { AnalyticsView } from "@/features/analytics/analytics-view";
import { getProjectAnalytics } from "@/lib/analytics/queries";
import { requireProjectAccessBySlug } from "@/lib/rbac";

export default async function ProjectAnalyticsPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; projectKey: string }>;
}) {
  const { workspaceSlug, projectKey } = await params;
  const access = await requireProjectAccessBySlug(
    workspaceSlug,
    projectKey,
    "analytics:read"
  );

  const initialAnalytics = await getProjectAnalytics(access.project.id, "14d");

  return (
    <Suspense fallback={<AnalyticsSkeleton />}>
      <AnalyticsView
        projectId={access.project.id}
        projectKey={access.project.key}
        projectName={access.project.name}
        workspaceSlug={workspaceSlug}
        initialAnalytics={initialAnalytics}
      />
    </Suspense>
  );
}
