import { NextResponse } from "next/server";
import { AppError, handleApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireTaskAccess } from "@/lib/rbac";
import { storageAdapter } from "@/lib/storage/local";
import {
  encodeRfc5987Filename,
  isPreviewableImageMime,
} from "@/lib/storage/validation";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ attachmentId: string }> }
) {
  try {
    await requireAuth();
    const { attachmentId } = await context.params;

    const attachment = await prisma.attachment.findUnique({
      where: { id: attachmentId },
      select: {
        id: true,
        taskId: true,
        type: true,
        name: true,
        storageKey: true,
        mimeType: true,
      },
    });

    if (!attachment || attachment.type !== "FILE" || !attachment.storageKey) {
      throw new AppError("NOT_FOUND", "Файл вложения не найден", 404);
    }

    await requireTaskAccess(attachment.taskId, "workspace:read");

    const buffer = await storageAdapter.read(attachment.storageKey);
    const url = new URL(request.url);
    const wantsInline = url.searchParams.get("inline") === "1";
    const allowInline =
      wantsInline && isPreviewableImageMime(attachment.mimeType);

    const dispositionType = allowInline ? "inline" : "attachment";
    const headers = new Headers({
      "Content-Type": attachment.mimeType ?? "application/octet-stream",
      "Content-Length": String(buffer.length),
      "Content-Disposition": `${dispositionType}; ${encodeRfc5987Filename(
        attachment.name
      )}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=300",
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
