import { randomUUID } from "node:crypto";
import { fromNodeHeaders } from "better-auth/node";
import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { userIdSchema, userRoles } from "@irruptive/shared";
import { z } from "zod";
import type { AuthorizationActor } from "../authorization/work-order-authorization.js";
import type { Logger } from "../logger.js";
import type { AIAnalysisService } from "../services/ai-analysis-service.js";
import type { CommentService } from "../services/comment-service.js";
import type { UserService } from "../services/user-service.js";
import type { WorkOrderActivityService } from "../services/work-order-activity-service.js";
import type { WorkOrderService } from "../services/work-order-service.js";

/** The subset of a Better Auth session the API relies on. */
export interface AuthSession {
  user: {
    id: string;
    role?: unknown;
  };
}

export type SessionResolver = (headers: Headers) => Promise<AuthSession | null>;

export interface AppServices {
  workOrders: WorkOrderService;
  comments: CommentService;
  users: UserService;
  workOrderActivity: WorkOrderActivityService;
  aiAnalyses: AIAnalysisService;
}

export interface Context {
  /** The authenticated user, or null when the request has no valid session. */
  actor: AuthorizationActor | null;
  services: AppServices;
  /** Request-scoped logger carrying the request ID. */
  logger: Logger;
  requestId: string;
}

const actorSchema = z.object({
  id: userIdSchema,
  role: z.enum(userRoles),
});

/**
 * Builds the per-request tRPC context.
 *
 * The actor always comes from the server-side session, never from client
 * input. Sessions with a malformed ID or unknown role are treated as anonymous.
 *
 * @param dependencies - Services, session resolver, and root logger.
 * @returns A tRPC Express `createContext` callback.
 */
export function createContextFactory(dependencies: {
  services: AppServices;
  resolveSession: SessionResolver;
  logger: Logger;
}) {
  return async ({
    req,
    res,
  }: CreateExpressContextOptions): Promise<Context> => {
    const requestId = req.header("x-request-id") ?? randomUUID();
    res.setHeader("x-request-id", requestId);

    const session = await dependencies.resolveSession(
      fromNodeHeaders(req.headers),
    );
    const actor = actorSchema.safeParse(session?.user);

    return {
      actor: actor.success ? actor.data : null,
      services: dependencies.services,
      logger: dependencies.logger.child({ requestId }),
      requestId,
    };
  };
}
