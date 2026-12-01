import { createRouter, type RouterHistory } from "@tanstack/react-router";
import type { RouterContext } from "@/lib/router-context";
import { routeTree } from "./routeTree.gen";

/**
 * Creates the application router.
 *
 * @param options.history - Overrides browser history (tests use memory
 * history).
 */
export function createAppRouter({
  history,
  ...context
}: RouterContext & { history?: RouterHistory }) {
  return createRouter({
    routeTree,
    context,
    ...(history === undefined ? {} : { history }),
    // Preload route data on hover/focus. TanStack Query owns freshness, so
    // the router never serves its own cached loader result.
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
