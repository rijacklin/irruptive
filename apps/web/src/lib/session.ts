import { queryOptions } from "@tanstack/react-query";
import { authClient } from "./auth-client";

export const sessionQueryKey = ["auth", "session"] as const;

/**
 * The Better Auth session, cached by TanStack Query so route guards and the
 * app shell share one request instead of fetching on every navigation.
 * Resolves to null when the user is signed out.
 */
export function sessionQueryOptions() {
  return queryOptions({
    queryKey: sessionQueryKey,
    queryFn: async () => {
      const { data, error } = await authClient.getSession();

      if (error) {
        throw new Error(error.message ?? "Could not load the session.");
      }

      return data;
    },
  });
}

const defaultRedirectPath = "/work-orders";

/**
 * Returns `path` when it is a same-origin location, otherwise the default
 * landing page. Prevents `?redirect=` from sending users to another site.
 */
export function safeRedirectPath(path: string | undefined): string {
  if (path === undefined || !path.startsWith("/")) {
    return defaultRedirectPath;
  }

  const url = new URL(path, window.location.origin);

  return url.origin === window.location.origin
    ? `${url.pathname}${url.search}${url.hash}`
    : defaultRedirectPath;
}

export type Session = typeof authClient.$Infer.Session;
