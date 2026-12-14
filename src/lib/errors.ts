import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

export type ErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export interface ApiSuccess<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorBody {
  code: ErrorCode;
  message: string;
  details?: Record<string, string[]>;
}

export interface ApiErrorResponse {
  error: ApiErrorBody;
}

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly status: number;
  public readonly details?: Record<string, string[]>;

  constructor(
    code: ErrorCode,
    message: string,
    status: number,
    details?: Record<string, string[]>
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function jsonSuccess<T>(
  data: T,
  options?: {
    status?: number;
    meta?: Record<string, unknown>;
    headers?: HeadersInit;
  }
): NextResponse<ApiSuccess<T>> {
  const payload: ApiSuccess<T> = options?.meta
    ? { data, meta: options.meta }
    : { data };

  return NextResponse.json(payload, {
    status: options?.status ?? 200,
    headers: options?.headers,
  });
}

export function jsonError(
  code: ErrorCode,
  message: string,
  status: number,
  details?: Record<string, string[]>,
  headers?: HeadersInit
): NextResponse<ApiErrorResponse> {
  const errorBody: ApiErrorBody = details
    ? { code, message, details }
    : { code, message };

  return NextResponse.json(
    { error: errorBody },
    { status, headers }
  );
}

export function zodErrorToDetails(error: ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
    const list = details[key] ?? [];
    list.push(issue.message);
    details[key] = list;
  }

  return details;
}

export function handleApiError(error: unknown): NextResponse<ApiErrorResponse> {
  if (error instanceof AppError) {
    return jsonError(error.code, error.message, error.status, error.details);
  }

  if (error instanceof ZodError) {
    return jsonError(
      "VALIDATION_ERROR",
      "Проверьте корректность заполненных полей",
      400,
      zodErrorToDetails(error)
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return jsonError(
        "CONFLICT",
        "Запись с такими данными уже существует",
        409
      );
    }

    if (error.code === "P2025") {
      return jsonError("NOT_FOUND", "Запрашиваемая запись не найдена", 404);
    }
  }

  console.error("[TaskFlow API Error]", error);
  return jsonError(
    "INTERNAL_ERROR",
    "Произошла внутренняя ошибка сервера. Повторите попытку позже",
    500
  );
}
