import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { safeRedirectPath, sessionQueryOptions } from "@/lib/session";
import { LoginPage } from "@/pages/login-page";

const loginSearchSchema = z.object({
  /** Where to return after signing in; checked by `safeRedirectPath`. */
  redirect: z.string().exactOptional(),
});

export const Route = createFileRoute("/login")({
  validateSearch: loginSearchSchema,
  beforeLoad: async ({ context, search }) => {
    const session = await context.queryClient.query({
      ...sessionQueryOptions(),
      // Reuse any cached session; signing in or out resets it.
      staleTime: "static",
    });

    if (session) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router control flow
      throw redirect({
        href: safeRedirectPath(search.redirect),
        replace: true,
      });
    }
  },
  component: LoginPage,
});
