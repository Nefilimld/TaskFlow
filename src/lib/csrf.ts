import { AppError } from "@/lib/errors";

function extractHostname(value: string): string | null {
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return null;
  }
}

export function assertSameOrigin(request: Request): void {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }

  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    throw new AppError("FORBIDDEN", "Недопустимый источник запроса", 403);
  }

  const allowedHosts = new Set<string>();
  const hostHeader = request.headers.get("host");
  if (hostHeader) {
    allowedHosts.add(hostHeader.toLowerCase());
  }

  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost) {
    for (const part of forwardedHost.split(",")) {
      const trimmed = part.trim().toLowerCase();
      if (trimmed) {
        allowedHosts.add(trimmed);
      }
    }
  }

  const authUrl = process.env.AUTH_URL;
  if (authUrl) {
    const authHost = extractHostname(authUrl);
    if (authHost) {
      allowedHosts.add(authHost);
    }
  }

  const origin = request.headers.get("origin");
  if (origin) {
    const originHost = extractHostname(origin);
    if (!originHost || !allowedHosts.has(originHost)) {
      throw new AppError("FORBIDDEN", "Недопустимый источник запроса", 403);
    }
    return;
  }

  const referer = request.headers.get("referer");
  if (referer) {
    const refererHost = extractHostname(referer);
    if (!refererHost || !allowedHosts.has(refererHost)) {
      throw new AppError("FORBIDDEN", "Недопустимый источник запроса", 403);
    }
    return;
  }

  if (
    process.env.NODE_ENV === "production" &&
    secFetchSite !== "same-origin" &&
    secFetchSite !== "none"
  ) {
    throw new AppError("FORBIDDEN", "Отсутствует подтверждение источника запроса", 403);
  }
}
