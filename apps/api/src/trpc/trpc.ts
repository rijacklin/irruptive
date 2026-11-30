import { initTRPC } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";
import {
  ApplicationError,
  AuthenticationRequiredError,
} from "../errors/application-error.js";
import type { Context } from "./context.js";

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    const validationError =
      error.code === "BAD_REQUEST" && error.cause instanceof ZodError
        ? error.cause
        : null;
    const isUnexpected =
      error.code === "INTERNAL_SERVER_ERROR" &&
      !(error instanceof ApplicationError);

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
        appCode:
          error instanceof ApplicationError
            ? error.appCode
            : validationError
              ? "VALIDATION_ERROR"
              : error.code,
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

/** Procedure that requires an authenticated session. */
export const authedProcedure = t.procedure.use(({ ctx, next }) => {
  if (ctx.actor === null) {
    throw new AuthenticationRequiredError();
  }

  return next({ ctx: { actor: ctx.actor } });
});
