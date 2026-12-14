import { AppError } from "@/lib/errors";

export const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
  "text/plain": ".txt",
  "text/csv": ".csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    ".docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
    ".xlsx",
};

const PREVIEWABLE_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export const DEFAULT_MAX_UPLOAD_MB = 10;

export function getMaxUploadBytes(): number {
  const raw = Number(
    process.env.MAX_UPLOAD_SIZE_MB ?? String(DEFAULT_MAX_UPLOAD_MB)
  );
  const mb =
    Number.isFinite(raw) && raw > 0
      ? Math.min(raw, 50)
      : DEFAULT_MAX_UPLOAD_MB;
  return mb * 1024 * 1024;
}

function matchesMagicBytes(mimeType: string, buffer: Buffer): boolean {
  if (buffer.length === 0) {
    return false;
  }

  switch (mimeType) {
    case "image/png":
      return (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case "image/jpeg":
      return (
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
      );
    case "image/webp":
      return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "application/pdf":
      return (
        buffer.length >= 4 &&
        buffer.subarray(0, 4).toString("ascii") === "%PDF"
      );
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
      return (
        buffer.length >= 4 &&
        buffer[0] === 0x50 &&
        buffer[1] === 0x4b &&
        (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07)
      );
    case "text/plain":
    case "text/csv": {
      const sample = buffer.subarray(0, 4096);
      return !sample.includes(0x00);
    }
    default:
      return false;
  }
}

export function isPreviewableImageMime(mimeType: string | null | undefined): boolean {
  return Boolean(mimeType && PREVIEWABLE_IMAGE_MIMES.has(mimeType));
}

export function validateFileUpload(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): {
  safeName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
} {
  const maxBytes = getMaxUploadBytes();
  const sizeBytes = params.buffer.length;

  if (sizeBytes === 0) {
    throw new AppError("VALIDATION_ERROR", "Нельзя загрузить пустой файл", 400);
  }

  if (sizeBytes > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new AppError(
      "PAYLOAD_TOO_LARGE",
      `Размер файла превышает допустимый предел (${maxMb} МБ)`,
      413
    );
  }

  const normalizedMime = params.mimeType.trim().toLowerCase();
  const extension = ALLOWED_MIME_EXTENSIONS[normalizedMime];
  if (!extension) {
    throw new AppError(
      "UNSUPPORTED_MEDIA_TYPE",
      "Неподдерживаемый формат файла. Разрешены PNG, JPEG, WEBP, PDF, TXT, CSV, DOCX и XLSX",
      415
    );
  }

  if (!matchesMagicBytes(normalizedMime, params.buffer)) {
    throw new AppError(
      "UNSUPPORTED_MEDIA_TYPE",
      "Содержимое файла не соответствует заявленному формату",
      415
    );
  }

  const cleanedName = params.fileName
    .replace(/[\r\n\0\\/]+/g, "_")
    .trim()
    .slice(0, 140);

  return {
    safeName: cleanedName || `attachment${extension}`,
    mimeType: normalizedMime,
    extension,
    sizeBytes,
  };
}

export function encodeRfc5987Filename(fileName: string): string {
  const fallback = fileName.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_");
  const encoded = encodeURIComponent(fileName).replace(
    /['()*!]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `filename="${fallback || "file"}"; filename*=UTF-8''${encoded}`;
}

export function parseSafeExternalUrl(rawUrl: string): {
  url: string;
  domain: string;
} {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new AppError(
      "VALIDATION_ERROR",
      "Укажите корректную ссылку, начинающуюся с https:// или http://",
      400
    );
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new AppError(
      "VALIDATION_ERROR",
      "Разрешены только ссылки с протоколом http:// или https://",
      400
    );
  }

  return {
    url: parsed.toString(),
    domain: parsed.hostname.replace(/^www\./i, ""),
  };
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) {
    return "0 Б";
  }
  if (bytes < 1024) {
    return `${bytes} Б`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} КБ`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}
