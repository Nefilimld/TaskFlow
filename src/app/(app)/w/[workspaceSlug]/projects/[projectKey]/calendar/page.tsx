import { Suspense } from "react";
import { CalendarSkeleton } from "@/components/ui/skeletons";
import { CalendarView } from "@/features/calendar/calendar-view";
import { getProjectBoardSnapshot } from "@/lib/board/queries";
import { requireProjectAccessBySlug } from "@/lib/rbac";

export default async function ProjectCalendarPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; projectKey: string }>;
}) {
  const { workspaceSlug, projectKey } = await params;
  const access = await requireProjectAccessBySlug(workspaceSlug, projectKey);
  const snapshot = await getProjectBoardSnapshot(access);

  return (
    <Suspense fallback={<CalendarSkeleton />}>
      <CalendarView initialData={snapshot} />
    </Suspense>
  );
}
