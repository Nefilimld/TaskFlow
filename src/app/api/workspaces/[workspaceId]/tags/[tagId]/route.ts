import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireWorkspacePermission } from "@/lib/rbac";
import {
  getClientMutationId,
  publishWorkspaceTagsChanged,
} from "@/lib/realtime";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ workspaceId: string; tagId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { workspaceId, tagId } = await context.params;
    const access = await requireWorkspacePermission(workspaceId, "tag:delete");
    const mutationId = getClientMutationId(request);

    const tag = await prisma.tag.findUnique({
      where: { id: tagId },
      select: { id: true, workspaceId: true },
    });

    if (!tag || tag.workspaceId !== workspaceId) {
      throw new AppError("NOT_FOUND", "Тег не найден", 404);
    }

    await prisma.tag.delete({ where: { id: tagId } });

    await publishWorkspaceTagsChanged(
      workspaceId,
      access.user.id,
      mutationId
    );

    return jsonSuccess({ deleted: true, tagId });
  } catch (error) {
    return handleApiError(error);
  }
}
