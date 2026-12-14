import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  __taskflowPrisma?: PrismaClient;
};

export const prisma: PrismaClient =
  globalForPrisma.__taskflowPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__taskflowPrisma = prisma;
}
