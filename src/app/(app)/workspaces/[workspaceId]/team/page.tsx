import { redirect } from "next/navigation";
import { requireWorkspaceRole } from "@/lib/rbac";

export default async function WorkspaceIdTeamRedirectPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const access = await requireWorkspaceRole(workspaceId, [
    "ADMIN",
    "MANAGER",
    "MEMBER",
    "VIEWER",
  ]);

  redirect(`/w/${access.workspace.slug}/team`);
}
