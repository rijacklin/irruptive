import { createFileRoute, redirect } from "@tanstack/react-router";
import { sessionQueryOptions } from "@/lib/session";

/**
 * Layout route that requires a session for every child route. This only
 * controls navigation; the API authorizes every request independently.
 */
export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.query({
      ...sessionQueryOptions(),
      // Reuse any cached session; signing in or out resets it.
      staleTime: "static",
    });

    if (!session) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router control flow
      throw redirect({
        to: "/login",
        search: { redirect: location.href },
        replace: true,
      });
    }

    return { session };
  },
});
