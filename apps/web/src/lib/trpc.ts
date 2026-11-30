import { createTRPCClient, httpBatchLink } from "@trpc/client";
import { createTRPCContext } from "@trpc/tanstack-react-query";
import superjson from "superjson";
import type { AppRouter } from "@irruptive/api/trpc";

export type { RouterInputs, RouterOutputs } from "@irruptive/api/trpc";

const apiBaseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export const { TRPCProvider, useTRPC } = createTRPCContext<AppRouter>();

/**
 * Creates the browser tRPC client.
 *
 * Requests include credentials so the Better Auth session cookie identifies
 * the actor; the client never sends a user ID of its own.
 */
export function createTrpcClient() {
  return createTRPCClient<AppRouter>({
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
