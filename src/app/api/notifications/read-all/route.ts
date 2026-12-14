import { assertSameOrigin } from "@/lib/csrf";
import { handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";
import { publishUserNotificationEvent } from "@/lib/realtime";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuth();

    const updated = await prisma.notification.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true },
    });

    if (updated.count > 0) {
      publishUserNotificationEvent({
        userId: user.id,
        type: "notification.read",
      });
    }

    return jsonSuccess({
      updatedCount: updated.count,
      unreadCount: 0,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
