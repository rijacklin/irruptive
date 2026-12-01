import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import type { AppRouter } from "@irruptive/api/trpc";
import { ThemeProvider } from "@/components/theme-provider";
import { createQueryClient } from "@/lib/query-client";
import { TRPCProvider, createTrpcClient } from "@/lib/trpc";
import { createAppRouter } from "./router";
import "./styles.css";

const queryClient = createQueryClient({
  onUnauthenticated: () => {
    if (window.location.pathname !== "/login") {
      window.location.assign("/login");
    }
  },
});
const trpcClient = createTrpcClient();
const router = createAppRouter({
  queryClient,
  // Route loaders run outside React, so they use the same options proxy the
  // `useTRPC()` hook provides to components.
  trpc: createTRPCOptionsProxy<AppRouter>({ client: trpcClient, queryClient }),
});

const rootElement = document.getElementById("root");

if (rootElement === null) {
  throw new Error("Missing application mount point in DOM");
}

createRoot(rootElement).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
          <RouterProvider router={router} />
        </TRPCProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
