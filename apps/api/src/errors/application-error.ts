import { TRPCError, type TRPC_ERROR_CODE_KEY } from "@trpc/server";

/**
 * Base class for expected application failures.
 *
 * Extending TRPCError lets tRPC derive the HTTP status from `code` without a
 * translation layer, while `appCode` stays a stable identifier for clients.
 */
export class ApplicationError extends TRPCError {
  constructor(
    code: TRPC_ERROR_CODE_KEY,
    public readonly appCode: string,
    message: string,
  ) {
    super({ code, message });
    this.name = "ApplicationError";
  }
}

export class AuthenticationRequiredError extends ApplicationError {
  constructor() {
    super(
      "UNAUTHORIZED",
      "AUTHENTICATION_REQUIRED",
      "Authentication is required.",
    );
  }
}

export class AuthorizationDeniedError extends ApplicationError {
  constructor() {
    super(
      "FORBIDDEN",
      "AUTHORIZATION_DENIED",
      "You do not have permission to perform this operation.",
    );
  }
}

export class WorkOrderNotFoundError extends ApplicationError {
  constructor(id: string) {
    super(
      "NOT_FOUND",
      "WORK_ORDER_NOT_FOUND",
      `Work order ${id} does not exist.`,
    );
  }
}

export class AssigneeNotEligibleError extends ApplicationError {
  constructor(id: string) {
    super(
      "UNPROCESSABLE_CONTENT",
      "ASSIGNEE_NOT_ELIGIBLE",
      `User ${id} is not eligible for work-order assignment.`,
    );
  }
}

export class AIProviderUnavailableError extends ApplicationError {
  constructor() {
    super(
      "SERVICE_UNAVAILABLE",
      "AI_PROVIDER_UNAVAILABLE",
      "AI analysis is not configured or is currently unavailable.",
    );
  }
}

export class AIProviderTimeoutError extends ApplicationError {
  constructor() {
    super(
      "GATEWAY_TIMEOUT",
      "AI_PROVIDER_TIMEOUT",
      "The AI provider request timed out.",
    );
  }
}

export class AIProviderRateLimitError extends ApplicationError {
  constructor() {
    super(
      "TOO_MANY_REQUESTS",
      "AI_PROVIDER_RATE_LIMITED",
      "The AI provider rate limit was exceeded.",
    );
  }
}

export class AIProviderOutputError extends ApplicationError {
  constructor() {
    super(
      "BAD_GATEWAY",
      "AI_PROVIDER_INVALID_OUTPUT",
      "The AI provider returned invalid output.",
    );
  }
}

export class AIProviderUpstreamError extends ApplicationError {
  constructor() {
    super(
      "BAD_GATEWAY",
      "AI_PROVIDER_FAILURE",
      "The AI provider request failed.",
    );
  }
}
