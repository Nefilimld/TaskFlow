import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";
import { publishUserNotificationEvent } from "@/lib/realtime";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ notificationId: string }> }
) {
  try {
    assertSameOrigin(request);
    const user = await requireAuth();
    const { notificationId } = await context.params;

    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
      select: { id: true, userId: true, isRead: true },
    });

    if (!notification || notification.userId !== user.id) {
      throw new AppError("NOT_FOUND", "Уведомление не найдено", 404);
    }

    if (!notification.isRead) {
      await prisma.notification.update({
        where: { id: notificationId },
        data: { isRead: true },
      });

      publishUserNotificationEvent({
        userId: user.id,
        type: "notification.read",
      });
    }

    const unreadCount = await prisma.notification.count({
      where: { userId: user.id, isRead: false },
    });

    return jsonSuccess({
      id: notificationId,
      isRead: true,
      unreadCount,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
