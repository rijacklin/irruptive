import type { ReactNode } from "react";
import { render } from "@testing-library/react";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import type { AppRouter } from "@irruptive/api/trpc";
import { vi } from "vitest";
import { ThemeProvider } from "@/components/theme-provider";
import { sessionQueryKey, type Session } from "@/lib/session";
import { createAppRouter } from "@/router";
import { testId } from "./ids";
import { createTrpcTestProviders, type ProcedureHandlers } from "./trpc";

export const testSession: Session = {
  user: {
    id: testId.user("11111111-1111-4111-8111-111111111111"),
    name: "Alex Requester",
    email: "alex@example.com",
    emailVerified: true,
    image: null,
    role: "requester",
    createdAt: new Date("2026-08-16T12:00:00.000Z"),
    updatedAt: new Date("2026-08-16T12:00:00.000Z"),
  },
  session: {
    id: "test-session",
    token: "session-token",
    userId: testId.user("11111111-1111-4111-8111-111111111111"),
    expiresAt: new Date("2099-01-01T00:00:00.000Z"),
    ipAddress: null,
    userAgent: null,
    createdAt: new Date("2026-08-16T12:00:00.000Z"),
    updatedAt: new Date("2026-08-16T12:00:00.000Z"),
  },
};

/**
 * jsdom lacks matchMedia (read by the app shell's ThemeProvider) and scrollTo
 * (called by the router's scroll restoration).
 */
function stubMissingBrowserApis() {
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  );
}

/**
 * Renders the application's real route tree at `path`.
 *
 * @param options.handlers - Responses for the procedures the routes call.
 * @param options.session - The cached session; null renders signed out.
 * The session is never refetched unless a test resets it.
 */
export function renderRoute(
  path: string,
  {
    handlers = {},
    session = testSession,
  }: { handlers?: ProcedureHandlers; session?: Session | null } = {},
) {
  stubMissingBrowserApis();

  const { queryClient, trpcClient, Providers } =
    createTrpcTestProviders(handlers);

  queryClient.setQueryDefaults(sessionQueryKey, { staleTime: Infinity });
  queryClient.setQueryData(sessionQueryKey, session);

  const router = createAppRouter({
    queryClient,
    trpc: createTRPCOptionsProxy<AppRouter>({
      client: trpcClient,
      queryClient,
    }),
    history: createMemoryHistory({ initialEntries: [path] }),
  });

  render(
    <ThemeProvider>
      <Providers>
        <RouterProvider router={router} />
      </Providers>
    </ThemeProvider>,
  );

  return { router, queryClient };
}

/**
 * Renders a component that needs router context (e.g. `<Link>`) without the
 * application's routes or their data requirements.
 */
export async function renderWithRouter(ui: ReactNode) {
  stubMissingBrowserApis();

  const router = createRouter({
    routeTree: createRootRoute({ component: () => ui }),
    history: createMemoryHistory(),
  });

  await router.load();

  return render(<RouterProvider router={router} />);
}
