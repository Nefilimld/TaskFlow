import { AppError } from "@/lib/errors";

const globalForRateLimit = globalThis as unknown as {
  __taskflowRateLimit?: Map<string, number[]>;
};

const store =
  globalForRateLimit.__taskflowRateLimit ?? new Map<string, number[]>();

if (process.env.NODE_ENV !== "production") {
  globalForRateLimit.__taskflowRateLimit = store;
}

export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "127.0.0.1";
}

export function assertRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
  message?: string;
}): void {
  const now = Date.now();
  const windowStart = now - params.windowMs;
  const timestamps = (store.get(params.key) ?? []).filter(
    (timestamp) => timestamp > windowStart
  );

  if (timestamps.length >= params.limit) {
    store.set(params.key, timestamps);
    throw new AppError(
      "RATE_LIMITED",
      params.message ?? "Слишком много запросов. Повторите попытку позже",
      429
    );
  }

  timestamps.push(now);
  store.set(params.key, timestamps);

  if (store.size > 5000) {
    for (const [entryKey, entryTimes] of store.entries()) {
      const fresh = entryTimes.filter((timestamp) => timestamp > windowStart);
      if (fresh.length === 0) {
        store.delete(entryKey);
      } else {
        store.set(entryKey, fresh);
      }
    }
  }
}
