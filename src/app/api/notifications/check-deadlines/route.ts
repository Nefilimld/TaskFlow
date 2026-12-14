import crypto from "node:crypto";
import { assertSameOrigin } from "@/lib/csrf";
import { handleApiError, jsonSuccess } from "@/lib/errors";
import {
  syncDeadlineNotificationsForAllUsers,
  syncDeadlineNotificationsForUser,
} from "@/lib/notifications/deadlines";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";

function isValidCronHeader(header: string | null, secret: string): boolean {
  if (!header || !secret) {
    return false;
  }

  const expected = `Bearer ${secret}`;
  const headerBuf = Buffer.from(header, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (headerBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(headerBuf, expectedBuf);
}

export async function POST(request: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    const authHeader = request.headers.get("authorization");

    if (cronSecret && isValidCronHeader(authHeader, cronSecret)) {
      const createdCount = await syncDeadlineNotificationsForAllUsers();
      return jsonSuccess({ scope: "all", createdCount });
    }

    assertSameOrigin(request);
    const user = await requireAuth();
    const createdCount = await syncDeadlineNotificationsForUser(user.id, {
      force: true,
    });
    const unreadCount = await prisma.notification.count({
      where: { userId: user.id, isRead: false },
    });

    return jsonSuccess({ scope: "user", createdCount, unreadCount });
  } catch (error) {
    return handleApiError(error);
  }
}
