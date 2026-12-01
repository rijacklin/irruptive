import { lazy, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Link,
  Navigate,
  Outlet,
  createRootRouteWithContext,
} from "@tanstack/react-router";
import { ThemeSelector } from "@/components/theme-selector";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import type { RouterContext } from "@/lib/router-context";
import { sessionQueryOptions } from "@/lib/session";

/** For local development only */
const RouterDevtools =
  import.meta.env.DEV && import.meta.env.MODE !== "test"
    ? lazy(() =>
        import("@tanstack/react-router-devtools").then((module) => ({
          default: module.TanStackRouterDevtools,
        })),
      )
    : () => null;

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: () => <Navigate to="/work-orders" replace />,
});

function RootLayout() {
  const session = useQuery(sessionQueryOptions());

  async function signOut() {
    await authClient.signOut();
    window.location.assign("/login");
  }

  return (
    <div className="min-h-screen">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            to="/work-orders"
            className="text-lg font-semibold tracking-tight"
          >
            Irruptive
          </Link>
          <div className="flex items-center gap-3">
            {session.data ? (
              <>
                <span className="hidden text-sm text-muted-foreground sm:inline">
                  {session.data.user.name}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void signOut()}
                >
                  Sign out
                </Button>
              </>
            ) : null}
            <ThemeSelector />
          </div>
        </div>
      </header>

      <Outlet />

      <Suspense>
        <RouterDevtools />
      </Suspense>
    </div>
  );
}
