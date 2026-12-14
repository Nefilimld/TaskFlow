import { handleApiError, jsonSuccess } from "@/lib/errors";
import { syncDeadlineNotificationsForUser } from "@/lib/notifications/deadlines";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";

export async function GET(request: Request) {
  try {
    const user = await requireAuth();

    await syncDeadlineNotificationsForUser(user.id).catch((err) => {
      console.error("[TaskFlow Deadline Sync Error]", err);
    });

    const url = new URL(request.url);
    const filter = url.searchParams.get("filter") === "unread" ? "unread" : "all";
    const rawLimit = Number(url.searchParams.get("limit") ?? "30");
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(Math.round(rawLimit), 60)
        : 30;

    const [itemsRaw, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: {
          userId: user.id,
          ...(filter === "unread" ? { isRead: false } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: limit,
        select: {
          id: true,
          type: true,
          title: true,
          message: true,
          linkUrl: true,
          isRead: true,
          createdAt: true,
          actor: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },
        },
      }),
      prisma.notification.count({
        where: { userId: user.id, isRead: false },
      }),
    ]);

    return jsonSuccess({
      items: itemsRaw.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
      })),
      unreadCount,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
