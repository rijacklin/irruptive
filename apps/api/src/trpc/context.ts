import { fromNodeHeaders } from "better-auth/node";
import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { userRoles, type UserRole } from "@irruptive/shared";
import type { AuthorizationActor } from "../authorization/work-order-authorization.js";
import type { AIAnalysisService } from "../services/ai-analysis-service.js";
import type { CommentService } from "../services/comment-service.js";
import type { UserService } from "../services/user-service.js";
import type { WorkOrderActivityService } from "../services/work-order-activity-service.js";
import type { WorkOrderService } from "../services/work-order-service.js";

export interface AuthSession {
  user: {
    id: string;
    role: UserRole;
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
}

function hasValidRole(role: unknown): role is UserRole {
  return typeof role === "string" && userRoles.includes(role as UserRole);
}

/**
 * Builds the per-request tRPC context.
 *
 * The actor always comes from the server-side session, never from client input.
 *
 * @param services - Application services exposed to procedures.
 * @param resolveSession - Resolves the session for the request headers.
 * @returns A tRPC Express `createContext` callback.
 */
export function createContextFactory(
  services: AppServices,
  resolveSession: SessionResolver,
) {
  return async ({ req }: CreateExpressContextOptions): Promise<Context> => {
    const session = await resolveSession(fromNodeHeaders(req.headers));
    const actor =
      session && hasValidRole(session.user.role)
        ? { id: session.user.id, role: session.user.role }
        : null;

    return { actor, services };
  };
}
