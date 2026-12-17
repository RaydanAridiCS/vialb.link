import { ZodError } from "zod";
import { waitText, type ActionError } from "@/lib/action-error";
import { databaseProblem } from "@/lib/db-errors";
import { DATABASE_RETRY_AFTER_SECONDS } from "@/lib/db-status";
import { logger } from "@/lib/logger";
import { isDomainError, RateLimitedError, type DomainErrorCode } from "@/server/errors";

export type ApiErrorCode = DomainErrorCode | "UNAVAILABLE" | "INTERNAL_ERROR";

/** The single mapping from domain errors to HTTP status codes. */
export const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  GONE: 410,
  RATE_LIMITED: 429,
  UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

export interface ApiErrorBody {
  error: { code: ApiErrorCode; message: string; details?: Record<string, unknown> };
}

export interface MappedError {
  status: number;
  body: ApiErrorBody;
  headers: Record<string, string>;
}

export function mapError(error: unknown): MappedError {
  if (error instanceof ZodError) {
    return {
      status: 400,
      headers: {},
      body: {
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed",
          details: { issues: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
        },
      },
    };
  }
  if (isDomainError(error)) {
    const headers: Record<string, string> = {};
    if (error instanceof RateLimitedError) headers["Retry-After"] = String(error.retryAfterSeconds);
    return {
      status: STATUS_BY_CODE[error.code],
      headers,
      body: {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
    };
  }
  logger.error({ err: error }, "Unhandled error");
  if (databaseProblem(error)) {
    return {
      status: STATUS_BY_CODE.UNAVAILABLE,
      headers: { "Retry-After": String(DATABASE_RETRY_AFTER_SECONDS) },
      body: {
        error: { code: "UNAVAILABLE", message: "Temporarily unavailable. Please try again in a moment." },
      },
    };
  }
  return {
    status: 500,
    headers: {},
    body: { error: { code: "INTERNAL_ERROR", message: "Something went wrong" } },
  };
}

export function errorResponse(error: unknown, extraHeaders: Record<string, string> = {}): Response {
  const mapped = mapError(error);
  return Response.json(mapped.body, {
    status: mapped.status,
    headers: { ...mapped.headers, ...extraHeaders },
  });
}

/** What server actions tell the browser (unexpected errors stay generic). */
export function actionError(error: unknown): ActionError {
  if (error instanceof RateLimitedError) {
    return {
      message: `${error.message.replace(/[,.]? (please )?try again later\.?$/i, "")}. Try again ${waitText(error.retryAfterSeconds)}.`,
      retryAfterSeconds: error.retryAfterSeconds,
    };
  }
  if (isDomainError(error)) {
    const field = error.details?.field;
    return { message: error.message, ...(typeof field === "string" ? { field } : {}) };
  }
  logger.error({ err: error }, "Server action failed");
  if (databaseProblem(error)) {
    return {
      message: "We cannot save or load anything right now. Nothing you typed is lost: try again in a minute.",
    };
  }
  return { message: "Something went wrong on our side. Please try again." };
}
