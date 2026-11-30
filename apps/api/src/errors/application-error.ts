/**
 * Expected application failures, independent of any transport.
 *
 * Services throw these; the tRPC layer maps `kind` to a transport status and
 * exposes `code` to clients as a stable identifier.
 */

export type ApplicationErrorKind =
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "unprocessable"
  | "unavailable"
  | "timeout"
  | "rate_limited"
  | "upstream";

export const applicationErrorCodes = [
  "AUTHENTICATION_REQUIRED",
  "AUTHORIZATION_DENIED",
  "WORK_ORDER_NOT_FOUND",
  "ASSIGNEE_NOT_ELIGIBLE",
  "AI_PROVIDER_UNAVAILABLE",
  "AI_PROVIDER_TIMEOUT",
  "AI_PROVIDER_RATE_LIMITED",
  "AI_PROVIDER_INVALID_OUTPUT",
  "AI_PROVIDER_FAILURE",
] as const;

export type ApplicationErrorCode = (typeof applicationErrorCodes)[number];

export class ApplicationError extends Error {
  constructor(
    public readonly kind: ApplicationErrorKind,
    public readonly code: ApplicationErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ApplicationError";
  }
}

export class AuthenticationRequiredError extends ApplicationError {
  constructor() {
    super(
      "unauthenticated",
      "AUTHENTICATION_REQUIRED",
      "Authentication is required.",
    );
  }
}

export class AuthorizationDeniedError extends ApplicationError {
  constructor() {
    super(
      "forbidden",
      "AUTHORIZATION_DENIED",
      "You do not have permission to perform this operation.",
    );
  }
}

export class WorkOrderNotFoundError extends ApplicationError {
  constructor(id: string) {
    super(
      "not_found",
      "WORK_ORDER_NOT_FOUND",
      `Work order ${id} does not exist.`,
    );
  }
}

export class AssigneeNotEligibleError extends ApplicationError {
  constructor(id: string) {
    super(
      "unprocessable",
      "ASSIGNEE_NOT_ELIGIBLE",
      `User ${id} is not eligible for work-order assignment.`,
    );
  }
}

export class AIProviderUnavailableError extends ApplicationError {
  constructor() {
    super(
      "unavailable",
      "AI_PROVIDER_UNAVAILABLE",
      "AI analysis is not configured or is currently unavailable.",
    );
  }
}

export class AIProviderTimeoutError extends ApplicationError {
  constructor() {
    super(
      "timeout",
      "AI_PROVIDER_TIMEOUT",
      "The AI provider request timed out.",
    );
  }
}

export class AIProviderRateLimitError extends ApplicationError {
  constructor() {
    super(
      "rate_limited",
      "AI_PROVIDER_RATE_LIMITED",
      "The AI provider rate limit was exceeded.",
    );
  }
}

export class AIProviderOutputError extends ApplicationError {
  constructor() {
    super(
      "upstream",
      "AI_PROVIDER_INVALID_OUTPUT",
      "The AI provider returned invalid output.",
    );
  }
}

export class AIProviderUpstreamError extends ApplicationError {
  constructor() {
    super("upstream", "AI_PROVIDER_FAILURE", "The AI provider request failed.");
  }
}
