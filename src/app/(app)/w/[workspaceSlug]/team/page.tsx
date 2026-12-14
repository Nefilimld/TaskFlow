import { Suspense } from "react";
import { TeamView } from "@/features/team/team-view";
import { TeamTableSkeleton } from "@/components/ui/skeletons";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceBySlug, ROLE_HIERARCHY } from "@/lib/rbac";

export default async function WorkspaceTeamPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const access = await requireWorkspaceBySlug(workspaceSlug);

  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId: access.workspace.id },
    orderBy: { joinedAt: "asc" },
    select: {
      id: true,
      role: true,
      joinedAt: true,
      user: {
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          image: true,
          title: true,
          isDemo: true,
        },
      },
    },
  });

  const sorted = [...members]
    .sort((a, b) => ROLE_HIERARCHY[b.role] - ROLE_HIERARCHY[a.role])
    .map((member) => ({
      ...member,
      joinedAt: member.joinedAt.toISOString(),
    }));

  return (
    <Suspense fallback={<div className="p-6"><TeamTableSkeleton /></div>}>
      <TeamView initialMembers={sorted} />
    </Suspense>
  );
}
