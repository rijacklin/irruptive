import { initTRPC, TRPCError, type TRPC_ERROR_CODE_KEY } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";
import {
  ApplicationError,
  AuthenticationRequiredError,
  type ApplicationErrorCode,
  type ApplicationErrorKind,
} from "../errors/application-error.js";
import type { Context } from "./context.js";

/** Stable identifiers clients may branch on. */
export type ApiErrorCode = ApplicationErrorCode | "VALIDATION_ERROR";

const trpcCodeByKind = {
  unauthenticated: "UNAUTHORIZED",
  forbidden: "FORBIDDEN",
  not_found: "NOT_FOUND",
  unprocessable: "UNPROCESSABLE_CONTENT",
  unavailable: "SERVICE_UNAVAILABLE",
  timeout: "GATEWAY_TIMEOUT",
  rate_limited: "TOO_MANY_REQUESTS",
  upstream: "BAD_GATEWAY",
} as const satisfies Record<ApplicationErrorKind, TRPC_ERROR_CODE_KEY>;

function applicationErrorOf(error: TRPCError): ApplicationError | null {
  return error.cause instanceof ApplicationError ? error.cause : null;
}

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    const applicationError = applicationErrorOf(error);
    const validationError =
      error.code === "BAD_REQUEST" && error.cause instanceof ZodError
        ? error.cause
        : null;
    const isUnexpected =
      error.code === "INTERNAL_SERVER_ERROR" && applicationError === null;
    const appCode: ApiErrorCode | null =
      applicationError?.code ?? (validationError ? "VALIDATION_ERROR" : null);

    return {
      ...shape,
      // Never expose messages from unexpected failures such as database errors.
      message: validationError
        ? "The request is invalid."
        : isUnexpected
          ? "An unexpected error occurred."
          : shape.message,
      // Built explicitly so stack traces stay in server logs, even in development.
      data: {
        code: shape.data.code,
        httpStatus: shape.data.httpStatus,
        path: shape.data.path,
        appCode,
        validationIssues:
          validationError?.issues.map((issue) => ({
            path: issue.path.map(String).join("."),
            code: issue.code,
            message: issue.message,
          })) ?? null,
      },
    };
  },
});

export const router = t.router;
export const createCallerFactory = t.createCallerFactory;

/**
 * Maps application errors to tRPC errors and logs every call with its
 * duration and outcome. Work-order content is never logged.
 */
const observedProcedure = t.procedure.use(async ({ ctx, path, type, next }) => {
  const startedAt = performance.now();
  const result = await next();
  const fields = {
    path,
    type,
    userId: ctx.actor?.id,
    durationMs: Math.round(performance.now() - startedAt),
  };

  if (result.ok) {
    ctx.logger.info(fields, "procedure succeeded");
    return result;
  }

  const applicationError = applicationErrorOf(result.error);

  if (applicationError) {
    ctx.logger.warn(
      { ...fields, appCode: applicationError.code },
      "procedure rejected",
    );
    throw new TRPCError({
      code: trpcCodeByKind[applicationError.kind],
      message: applicationError.message,
      cause: applicationError,
    });
  }

  if (result.error.code === "INTERNAL_SERVER_ERROR") {
    ctx.logger.error(
      { ...fields, err: result.error.cause ?? result.error },
      "procedure failed",
    );
  } else {
    ctx.logger.warn(
      { ...fields, code: result.error.code },
      "procedure rejected",
    );
  }

  return result;
});

/** Procedure that requires an authenticated session. */
export const authedProcedure = observedProcedure.use(({ ctx, next }) => {
  if (ctx.actor === null) {
    throw new AuthenticationRequiredError();
  }

  return next({ ctx: { actor: ctx.actor } });
});
