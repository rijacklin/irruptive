import cors from "cors";
import express from "express";
import type { RequestHandler } from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { notFoundHandler } from "./middleware/not-found-handler.js";
import { appRouter } from "./trpc/router.js";
import {
  createContextFactory,
  type AppServices,
  type SessionResolver,
} from "./trpc/context.js";
import type { Logger } from "./logger.js";

export interface AppDependencies {
  services: AppServices;
  authHandler: RequestHandler;
  resolveSession: SessionResolver;
  webOrigin: string;
  logger: Logger;
}

/**
 * Constructs the app instance with provided dependencies.
 *
 * @param dependencies - Collection of dependencies passed to application instance.
 * @returns An Express app instance.
 */
export function createApp(dependencies: AppDependencies) {
  const app = express();

  app.disable("x-powered-by");
  app.use(
    cors({
      origin: dependencies.webOrigin,
      credentials: true,
    }),
  );

  /** catch-all for mounting Better Auth router handler with Express 5. */
  app.all("/api/auth/*splat", dependencies.authHandler);

  /** liveness probe for application's web api. */
  app.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  /** application API; every procedure requires an authenticated session. */
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext: createContextFactory(dependencies),
      onError({ error, ctx }) {
        // Procedure outcomes are logged by the tRPC middleware; this only
        // catches failures that happen before a context exists.
        if (ctx === undefined) {
          dependencies.logger.error({ err: error }, "tRPC request failed");
        }
      },
    }),
  );

  app.use(notFoundHandler);

  return app;
}
