import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { auth } from "@/lib/auth";
import { getWorkspaceShellData } from "@/lib/workspaces/queries";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ workspaceSlug: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { workspaceSlug } = await params;
  const shellData = await getWorkspaceShellData(workspaceSlug, session.user.id);

  if (!shellData) {
    notFound();
  }

  return <AppShell shellData={shellData}>{children}</AppShell>;
}
