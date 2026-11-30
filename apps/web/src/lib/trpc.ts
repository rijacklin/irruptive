import {
  createTRPCClient,
  httpBatchLink,
  routerType,
  TRPCClientError,
} from "@trpc/client";
import { createTRPCContext } from "@trpc/tanstack-react-query";
import superjson from "superjson";
import type { ApiErrorCode, AppRouter } from "@irruptive/api/trpc";

export type {
  ApiErrorCode,
  RouterInputs,
  RouterOutputs,
} from "@irruptive/api/trpc";

const apiBaseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export const { TRPCProvider, useTRPC } = createTRPCContext<AppRouter>();

/**
 * Creates the browser tRPC client.
 *
 * Requests include credentials so the Better Auth session cookie identifies
 * the actor; the client never sends a user ID of its own.
 */
export function createTrpcClient() {
  return createTRPCClient({
    router: routerType<AppRouter>(),
    links: [
      httpBatchLink({
        url: new URL("/api/trpc", apiBaseUrl).toString(),
        transformer: superjson,
        fetch: (url, options) =>
          // tRPC's fetch options allow `signal: undefined`, which
          // exactOptionalPropertyTypes rejects for the DOM RequestInit type.
          fetch(url, { ...(options as RequestInit), credentials: "include" }),
      }),
    ],
  });
}

/** Narrows an unknown error to a tRPC error from this API. */
export function isApiError(
  error: unknown,
): error is TRPCClientError<AppRouter> {
  return error instanceof TRPCClientError;
}

/**
 * Returns the stable application error code, or null for transport failures
 * and unexpected server errors.
 */
export function getApiErrorCode(error: unknown): ApiErrorCode | null {
  return isApiError(error) ? (error.data?.appCode ?? null) : null;
}

/** Returns the HTTP status of an API error, if the server responded. */
export function getHttpStatus(error: unknown): number | null {
  return isApiError(error) ? (error.data?.httpStatus ?? null) : null;
}
