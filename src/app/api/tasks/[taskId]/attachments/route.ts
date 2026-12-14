import crypto from "node:crypto";
import { assertSameOrigin } from "@/lib/csrf";
import { AppError, handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireTaskAccess } from "@/lib/rbac";
import { getClientMutationId, publishProjectEvent } from "@/lib/realtime";
import { storageAdapter } from "@/lib/storage/local";
import {
  getMaxUploadBytes,
  isPreviewableImageMime,
  parseSafeExternalUrl,
  validateFileUpload,
} from "@/lib/storage/validation";
import { createLinkAttachmentSchema } from "@/lib/validations/board";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    assertSameOrigin(request);
    const { taskId } = await context.params;
    const access = await requireTaskAccess(taskId, "attachment:create");
    const mutationId = getClientMutationId(request);

    const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const fileEntry = formData.get("file");

      if (!(fileEntry instanceof File)) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Выберите файл для загрузки",
          400
        );
      }

      if (fileEntry.size === 0) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Нельзя загрузить пустой файл",
          400
        );
      }

      const maxBytes = getMaxUploadBytes();
      if (fileEntry.size > maxBytes) {
        const maxMb = Math.round(maxBytes / (1024 * 1024));
        throw new AppError(
          "PAYLOAD_TOO_LARGE",
          `Размер файла превышает допустимый предел (${maxMb} МБ)`,
          413
        );
      }

      const setAsCover = formData.get("setAsCover") === "true";
      const arrayBuffer = await fileEntry.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const validated = validateFileUpload({
        fileName: fileEntry.name || "file",
        mimeType: fileEntry.type || "application/octet-stream",
        buffer,
      });

      const storageKey = `${access.workspace.id}/${taskId}/${crypto.randomUUID()}${validated.extension}`;
      await storageAdapter.put(storageKey, buffer);

      try {
        const result = await prisma.$transaction(async (tx) => {
          const attachment = await tx.attachment.create({
            data: {
              taskId,
              uploaderId: access.user.id,
              type: "FILE",
              name: validated.safeName,
              storageKey,
              mimeType: validated.mimeType,
              sizeBytes: validated.sizeBytes,
            },
            select: {
              id: true,
              taskId: true,
              type: true,
              name: true,
              url: true,
              mimeType: true,
              sizeBytes: true,
              domain: true,
              createdAt: true,
              uploader: {
                select: {
                  id: true,
                  name: true,
                  username: true,
                },
              },
            },
          });

          const canBeCover = isPreviewableImageMime(attachment.mimeType);
          const appliedCover = setAsCover && canBeCover;
          const previewUrl = canBeCover
            ? `/api/attachments/${attachment.id}/download?inline=1`
            : null;

          if (appliedCover && previewUrl) {
            await tx.task.update({
              where: { id: taskId },
              data: {
                coverAttachmentId: attachment.id,
                coverUrl: previewUrl,
              },
            });

            await tx.activityLog.create({
              data: {
                taskId,
                actorId: access.user.id,
                action: "COVER_UPDATED",
                metadata: { coverUrl: previewUrl },
              },
            });
          }

          await tx.activityLog.create({
            data: {
              taskId,
              actorId: access.user.id,
              action: "ATTACHMENT_ADDED",
              metadata: { name: attachment.name, type: "FILE" },
            },
          });

          const attachmentCount = await tx.attachment.count({
            where: { taskId },
          });

          return {
            attachment: {
              id: attachment.id,
              taskId: attachment.taskId,
              type: attachment.type,
              name: attachment.name,
              url: attachment.url,
              downloadUrl: `/api/attachments/${attachment.id}/download`,
              previewUrl,
              mimeType: attachment.mimeType,
              sizeBytes: attachment.sizeBytes,
              domain: attachment.domain,
              isCover: appliedCover,
              createdAt: attachment.createdAt.toISOString(),
              uploader: attachment.uploader,
            },
            attachmentCount,
            coverUrl: appliedCover ? previewUrl : undefined,
          };
        });

        publishProjectEvent({
          type: "attachment.changed",
          projectId: access.project.id,
          taskId,
          actorId: access.user.id,
          mutationId,
        });

        return jsonSuccess(result, { status: 201 });
      } catch (dbError) {
        await storageAdapter.delete(storageKey).catch(() => undefined);
        throw dbError;
      }
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      throw new AppError(
        "VALIDATION_ERROR",
        "Некорректный формат тела запроса",
        400
      );
    }

    const parsed = createLinkAttachmentSchema.parse(rawBody);
    const safeUrl = parseSafeExternalUrl(parsed.url);
    const linkName = parsed.name?.trim() || safeUrl.domain;

    const result = await prisma.$transaction(async (tx) => {
      const attachment = await tx.attachment.create({
        data: {
          taskId,
          uploaderId: access.user.id,
          type: "LINK",
          name: linkName,
          url: safeUrl.url,
          domain: safeUrl.domain,
        },
        select: {
          id: true,
          taskId: true,
          type: true,
          name: true,
          url: true,
          mimeType: true,
          sizeBytes: true,
          domain: true,
          createdAt: true,
          uploader: {
            select: {
              id: true,
              name: true,
              username: true,
            },
          },
        },
      });

      await tx.activityLog.create({
        data: {
          taskId,
          actorId: access.user.id,
          action: "ATTACHMENT_ADDED",
          metadata: { name: attachment.name, type: "LINK" },
        },
      });

      const attachmentCount = await tx.attachment.count({ where: { taskId } });

      return {
        attachment: {
          id: attachment.id,
          taskId: attachment.taskId,
          type: attachment.type,
          name: attachment.name,
          url: attachment.url,
          downloadUrl: null,
          previewUrl: null,
          mimeType: attachment.mimeType,
          sizeBytes: attachment.sizeBytes,
          domain: attachment.domain,
          isCover: false,
          createdAt: attachment.createdAt.toISOString(),
          uploader: attachment.uploader,
        },
        attachmentCount,
      };
    });

    publishProjectEvent({
      type: "attachment.changed",
      projectId: access.project.id,
      taskId,
      actorId: access.user.id,
      mutationId,
    });

    return jsonSuccess(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
