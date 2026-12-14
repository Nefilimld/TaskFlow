import fs from "node:fs/promises";
import path from "node:path";
import { AppError } from "@/lib/errors";
import type { StorageAdapter } from "@/lib/storage/adapter";

function getUploadRoot(): string {
  const configured = process.env.UPLOAD_DIR?.trim() || "./storage/uploads";
  return path.resolve(process.cwd(), configured);
}

export class LocalStorageAdapter implements StorageAdapter {
  private resolveSafePath(storageKey: string): string {
    const cleanKey = storageKey.replace(/^\/+/, "");
    if (!cleanKey || cleanKey.includes("..")) {
      throw new AppError("FORBIDDEN", "Недопустимый путь к файлу", 403);
    }

    const root = getUploadRoot();
    const resolved = path.resolve(root, cleanKey);
    const rootWithSep = root.endsWith(path.sep) ? root : `${root}${path.sep}`;

    if (!resolved.startsWith(rootWithSep)) {
      throw new AppError("FORBIDDEN", "Недопустимый путь к файлу", 403);
    }

    return resolved;
  }

  async put(storageKey: string, data: Buffer): Promise<void> {
    const filePath = this.resolveSafePath(storageKey);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, data);
  }

  async read(storageKey: string): Promise<Buffer> {
    const filePath = this.resolveSafePath(storageKey);
    try {
      return await fs.readFile(filePath);
    } catch {
      throw new AppError("NOT_FOUND", "Файл вложения не найден на диске", 404);
    }
  }

  async delete(storageKey: string): Promise<void> {
    const filePath = this.resolveSafePath(storageKey);
    try {
      await fs.unlink(filePath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException | null)?.code;
      if (code !== "ENOENT") {
        throw error;
      }
    }
  }
}

export const storageAdapter: StorageAdapter = new LocalStorageAdapter();
